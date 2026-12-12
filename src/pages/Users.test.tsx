import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fetchUserById, fetchUsers, type User } from '../api/client';
import { deferred, renderWithProviders } from '../test/utils';
import Users from './Users';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  fetchUsers: vi.fn(),
  fetchUserById: vi.fn(),
}));

const users: User[] = [
  {
    id: 'u1',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    role: 'admin',
    createdAt: '2025-12-01T09:00:00Z',
    lastLogin: '2026-01-02T08:30:00Z',
  },
  {
    id: 'u2',
    name: 'Alan Turing',
    email: 'alan@example.com',
    role: 'viewer',
    createdAt: '2025-12-15T12:00:00Z',
    lastLogin: '2026-01-03T17:45:00Z',
  },
];

/** The <dd> paired with a <dt> label in the details panel. */
function detail(label: string) {
  return screen.getByText(label, { selector: 'dt' }).nextElementSibling?.textContent;
}

describe('Users page', () => {
  it('shows a spinner, then a row per user with their role', async () => {
    const pending = deferred<User[]>();
    vi.mocked(fetchUsers).mockReturnValue(pending.promise);

    const { container } = renderWithProviders(<Users />);
    expect(container.querySelector('.animate-spin')).toBeInTheDocument();

    pending.resolve(users);

    const row = (await screen.findByText('Ada Lovelace')).closest('tr') as HTMLElement;
    expect(within(row).getByText('ada@example.com')).toBeInTheDocument();
    expect(within(row).getByText('admin')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(fetchUserById).not.toHaveBeenCalled();
  });

  it('opens a details panel for the clicked user and closes it again', async () => {
    vi.mocked(fetchUsers).mockResolvedValue(users);
    const detailRequest = deferred<User>();
    vi.mocked(fetchUserById).mockReturnValue(detailRequest.promise);

    const { user, container } = renderWithProviders(<Users />);
    await user.click(await screen.findByText('Alan Turing'));

    expect(fetchUserById).toHaveBeenCalledExactlyOnceWith('u2');
    expect(container.querySelector('.animate-spin')).toBeInTheDocument();

    detailRequest.resolve(users[1]);

    expect(await screen.findByText('User Details')).toBeInTheDocument();
    expect(detail('Email')).toBe('alan@example.com');
    expect(detail('Role')).toBe('viewer');
    expect(detail('Last Login')).toBe(new Date(users[1].lastLogin).toLocaleString());

    await user.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByText('User Details')).not.toBeInTheDocument());
    // The list itself is untouched.
    expect(screen.getByText('Alan Turing')).toBeInTheDocument();
  });

  it('explains a failed details request in the panel, which can still be closed', async () => {
    vi.mocked(fetchUsers).mockResolvedValue(users);
    vi.mocked(fetchUserById).mockRejectedValue(new Error('User u2 not found'));

    const { user } = renderWithProviders(<Users />);
    await user.click(await screen.findByText('Alan Turing'));

    expect(await screen.findByText('Failed to load user details')).toBeInTheDocument();
    expect(screen.getByText('User u2 not found')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByText('Failed to load user details')).not.toBeInTheDocument());
    expect(screen.getByText('Alan Turing')).toBeInTheDocument();
  });

  it('shows the empty message when there are no users', async () => {
    vi.mocked(fetchUsers).mockResolvedValue([]);

    renderWithProviders(<Users />);

    expect(await screen.findByText('No users found.')).toBeInTheDocument();
  });

  it('shows an error banner when the user list fails to load', async () => {
    vi.mocked(fetchUsers).mockRejectedValue(new Error('Request failed with status code 401'));

    renderWithProviders(<Users />);

    expect(await screen.findByText('Failed to load users')).toBeInTheDocument();
    expect(screen.getByText('Request failed with status code 401')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
