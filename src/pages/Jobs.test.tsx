import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fetchJobs, retryJob, type Job } from '../api/client';
import { deferred, renderWithProviders } from '../test/utils';
import Jobs from './Jobs';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  fetchJobs: vi.fn(),
  retryJob: vi.fn(),
}));

const job = (id: string, status: Job['status']): Job => ({
  id,
  name: `job-${id}`,
  status,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:05:00Z',
});

const jobs = [job('j1', 'completed'), job('j2', 'running'), job('j3', 'failed')];

function rowFor(name: string) {
  return screen.getByText(name).closest('tr') as HTMLElement;
}

describe('Jobs page', () => {
  it('lists jobs with status badges and offers Retry only for failed jobs', async () => {
    vi.mocked(fetchJobs).mockResolvedValue(jobs);

    renderWithProviders(<Jobs />);

    expect(await screen.findByText('job-j1')).toBeInTheDocument();
    expect(fetchJobs).toHaveBeenCalledWith('all');
    expect(within(rowFor('job-j1')).getByText('completed')).toHaveClass('bg-green-100');
    expect(within(rowFor('job-j3')).getByText('failed')).toHaveClass('bg-red-100');
    expect(within(rowFor('job-j3')).getByText(new Date(jobs[2].createdAt).toLocaleString())).toBeInTheDocument();

    expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(1);
    expect(within(rowFor('job-j3')).getByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(within(rowFor('job-j1')).queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it('refetches with the chosen status when a filter button is clicked', async () => {
    vi.mocked(fetchJobs).mockImplementation(async (status) =>
      status === 'failed' ? [job('j3', 'failed')] : jobs,
    );

    const { user } = renderWithProviders(<Jobs />);
    await screen.findByText('job-j1');

    await user.click(screen.getByRole('button', { name: 'failed' }));

    await waitFor(() => expect(screen.queryByText('job-j1')).not.toBeInTheDocument());
    expect(screen.getByText('job-j3')).toBeInTheDocument();
    expect(fetchJobs).toHaveBeenLastCalledWith('failed');
    expect(screen.getByRole('button', { name: 'failed' })).toHaveClass('bg-indigo-600');
    expect(screen.getByRole('button', { name: 'all' })).not.toHaveClass('bg-indigo-600');
  });

  it('retries a failed job, shows progress, then reloads the list', async () => {
    vi.mocked(fetchJobs).mockResolvedValue(jobs);
    const retry = deferred<Job>();
    vi.mocked(retryJob).mockReturnValue(retry.promise);

    const { user } = renderWithProviders(<Jobs />);
    await user.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(vi.mocked(retryJob).mock.calls[0][0]).toBe('j3');
    expect(await screen.findByRole('button', { name: 'Retrying…' })).toBeDisabled();
    expect(fetchJobs).toHaveBeenCalledTimes(1);

    vi.mocked(fetchJobs).mockResolvedValue([job('j1', 'completed'), job('j2', 'running'), job('j3', 'pending')]);
    retry.resolve(job('j3', 'pending'));

    await waitFor(() => expect(screen.queryByRole('button', { name: /Retry/ })).not.toBeInTheDocument());
    expect(fetchJobs).toHaveBeenCalledTimes(2);
    expect(within(rowFor('job-j3')).getByText('pending')).toBeInTheDocument();
  });

  it('shows retry progress only on the rows being retried, even with two in flight', async () => {
    vi.mocked(fetchJobs).mockResolvedValue([job('j1', 'failed'), job('j2', 'failed'), job('j3', 'failed')]);
    const first = deferred<Job>();
    const second = deferred<Job>();
    vi.mocked(retryJob).mockImplementation((id) => (id === 'j1' ? first.promise : second.promise));

    const { user } = renderWithProviders(<Jobs />);
    await screen.findByText('job-j1');

    await user.click(within(rowFor('job-j1')).getByRole('button', { name: 'Retry' }));
    expect(await within(rowFor('job-j1')).findByRole('button', { name: 'Retrying…' })).toBeDisabled();
    expect(within(rowFor('job-j2')).getByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(within(rowFor('job-j3')).getByRole('button', { name: 'Retry' })).toBeEnabled();

    await user.click(within(rowFor('job-j2')).getByRole('button', { name: 'Retry' }));
    expect(await within(rowFor('job-j2')).findByRole('button', { name: 'Retrying…' })).toBeDisabled();
    // j1's request is still running, so its button must stay in progress.
    expect(within(rowFor('job-j1')).getByRole('button', { name: 'Retrying…' })).toBeDisabled();

    first.resolve(job('j1', 'pending'));
    await waitFor(() =>
      expect(within(rowFor('job-j1')).getByRole('button', { name: 'Retry' })).toBeEnabled(),
    );
    expect(within(rowFor('job-j2')).getByRole('button', { name: 'Retrying…' })).toBeDisabled();
    second.resolve(job('j2', 'pending'));
  });

  it('explains a failed retry on that row, and clears it when retried again', async () => {
    vi.mocked(fetchJobs).mockResolvedValue([job('j1', 'failed'), job('j2', 'failed')]);
    vi.mocked(retryJob).mockRejectedValueOnce(new Error('Job j1 has no retries left'));

    const { user } = renderWithProviders(<Jobs />);
    await screen.findByText('job-j1');

    await user.click(within(rowFor('job-j1')).getByRole('button', { name: 'Retry' }));

    expect(await within(rowFor('job-j1')).findByRole('alert')).toHaveTextContent('Job j1 has no retries left');
    expect(within(rowFor('job-j1')).getByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(within(rowFor('job-j2')).queryByRole('alert')).not.toBeInTheDocument();
    // A failed retry doesn't change the job, so the list isn't reloaded.
    expect(fetchJobs).toHaveBeenCalledTimes(1);

    const again = deferred<Job>();
    vi.mocked(retryJob).mockReturnValueOnce(again.promise);
    await user.click(within(rowFor('job-j1')).getByRole('button', { name: 'Retry' }));

    expect(await within(rowFor('job-j1')).findByRole('button', { name: 'Retrying…' })).toBeDisabled();
    expect(within(rowFor('job-j1')).queryByRole('alert')).not.toBeInTheDocument();
    again.resolve(job('j1', 'pending'));
  });

  it('shows a spinner while loading, then the empty message for an empty list', async () => {
    const pending = deferred<Job[]>();
    vi.mocked(fetchJobs).mockReturnValue(pending.promise);

    const { container } = renderWithProviders(<Jobs />);

    expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    pending.resolve([]);

    expect(await screen.findByText('No jobs found.')).toBeInTheDocument();
    expect(container.querySelector('.animate-spin')).not.toBeInTheDocument();
  });

  it('shows an error banner instead of the table when the request fails', async () => {
    vi.mocked(fetchJobs).mockRejectedValue(new Error('timeout of 10000ms exceeded'));

    renderWithProviders(<Jobs />);

    expect(await screen.findByText('Failed to load jobs')).toBeInTheDocument();
    expect(screen.getByText('timeout of 10000ms exceeded')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    // The filter bar stays usable so the admin can try another view.
    expect(screen.getByRole('button', { name: 'pending' })).toBeEnabled();
  });
});
