import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fetchJobs, retryJob, type Job } from '../api/client';
import { createQueryWrapper, createTestQueryClient } from '../test/utils';
import { useJobs, useRetryJob } from './useJobs';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  fetchJobs: vi.fn(),
  retryJob: vi.fn(),
}));

const failedJob: Job = {
  id: 'j1',
  name: 'send-welcome-email',
  status: 'failed',
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:05:00Z',
  error: 'SMTP timeout',
};

describe('useJobs', () => {
  it('caches each status filter under its own key', async () => {
    vi.mocked(fetchJobs).mockImplementation(async (status) => (status === 'failed' ? [failedJob] : []));

    const { result, rerender } = renderHook(({ status }) => useJobs(status), {
      wrapper: createQueryWrapper(),
      initialProps: { status: 'failed' },
    });
    await waitFor(() => expect(result.current.data).toEqual([failedJob]));

    rerender({ status: 'all' });
    await waitFor(() => expect(result.current.data).toEqual([]));

    // Switching back is served from the ['jobs', 'failed'] cache entry first.
    rerender({ status: 'failed' });
    expect(result.current.data).toEqual([failedJob]);
    expect(vi.mocked(fetchJobs).mock.calls.slice(0, 2)).toEqual([['failed'], ['all']]);
  });
});

describe('useRetryJob', () => {
  it('retries the job and refetches every cached jobs list on success', async () => {
    const queryClient = createTestQueryClient();
    vi.mocked(fetchJobs).mockResolvedValue([failedJob]);
    vi.mocked(retryJob).mockResolvedValue({ ...failedJob, status: 'pending' });

    const { result } = renderHook(
      () => ({ all: useJobs('all'), failed: useJobs('failed'), retry: useRetryJob() }),
      { wrapper: createQueryWrapper(queryClient) },
    );
    await waitFor(() => expect(result.current.all.isSuccess && result.current.failed.isSuccess).toBe(true));
    expect(fetchJobs).toHaveBeenCalledTimes(2);

    await act(() => result.current.retry.mutateAsync('j1'));

    expect(vi.mocked(retryJob).mock.calls[0][0]).toBe('j1');
    // invalidateQueries({ queryKey: ['jobs'] }) matches both ['jobs','all'] and ['jobs','failed'].
    await waitFor(() => expect(fetchJobs).toHaveBeenCalledTimes(4));
    expect(vi.mocked(fetchJobs).mock.calls.slice(2).map(([s]) => s).sort()).toEqual(['all', 'failed']);
  });

  it('does not refetch jobs when the retry fails', async () => {
    vi.mocked(fetchJobs).mockResolvedValue([failedJob]);
    vi.mocked(retryJob).mockRejectedValue(new Error('Job is not in a failed state'));

    const { result } = renderHook(() => ({ jobs: useJobs('all'), retry: useRetryJob() }), {
      wrapper: createQueryWrapper(),
    });
    await waitFor(() => expect(result.current.jobs.isSuccess).toBe(true));

    await act(async () => {
      await expect(result.current.retry.mutateAsync('j1')).rejects.toThrow('Job is not in a failed state');
    });

    await waitFor(() => expect(result.current.retry.isError).toBe(true));
    expect(fetchJobs).toHaveBeenCalledTimes(1);
  });
});
