import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fetchUserById, fetchUsers, type User } from '../api/client';
import { createQueryWrapper } from '../test/utils';
import { useUser, useUsers } from './useUsers';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  fetchUsers: vi.fn(),
  fetchUserById: vi.fn(),
}));

const ada: User = {
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  role: 'admin',
  createdAt: '2025-12-01T09:00:00Z',
  lastLogin: '2026-01-02T08:30:00Z',
};

describe('useUsers', () => {
  it('loads the user list', async () => {
    vi.mocked(fetchUsers).mockResolvedValue([ada]);

    const { result } = renderHook(() => useUsers(), { wrapper: createQueryWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([ada]);
  });
});

describe('useUser', () => {
  it('stays idle with an empty id and fetches once an id is provided', async () => {
    vi.mocked(fetchUserById).mockResolvedValue(ada);

    const { result, rerender } = renderHook(({ id }) => useUser(id), {
      wrapper: createQueryWrapper(),
      initialProps: { id: '' },
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.data).toBeUndefined();
    expect(fetchUserById).not.toHaveBeenCalled();

    rerender({ id: 'u1' });

    await waitFor(() => expect(result.current.data).toEqual(ada));
    expect(fetchUserById).toHaveBeenCalledExactlyOnceWith('u1');
  });
});
