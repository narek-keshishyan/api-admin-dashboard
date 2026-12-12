import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fetchRateLimits, resetRateLimit, type RateLimit } from '../api/client';
import { deferred, renderWithProviders } from '../test/utils';
import RateLimits from './RateLimits';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  fetchRateLimits: vi.fn(),
  resetRateLimit: vi.fn(),
}));

const resetsAt = '2026-01-01T12:30:00Z';
const limits: RateLimit[] = [
  { endpoint: '/auth/login', limit: 100, remaining: 5, resetsAt }, // 95% used
  { endpoint: '/jobs', limit: 200, remaining: 50, resetsAt }, // 75% used
  { endpoint: '/users', limit: 1000, remaining: 999, resetsAt }, // 0.1% -> rounds to 0%
];

/** The Card (outer div) whose title is the endpoint. */
function card(endpoint: string) {
  return screen.getByText(endpoint).closest('div.rounded-2xl') as HTMLElement;
}

function bar(endpoint: string) {
  return card(endpoint).querySelector('.h-full') as HTMLElement;
}

describe('Rate Limits page', () => {
  it('shows usage, a rounded percentage and a colour-coded bar per endpoint', async () => {
    vi.mocked(fetchRateLimits).mockResolvedValue(limits);

    renderWithProviders(<RateLimits />);
    await screen.findByText('/auth/login');

    expect(card('/auth/login')).toHaveTextContent('95 / 100 used');
    expect(card('/auth/login')).toHaveTextContent('95%');
    expect(card('/auth/login')).toHaveTextContent(`Resets at ${new Date(resetsAt).toLocaleTimeString()}`);
    expect(bar('/auth/login')).toHaveStyle({ width: '95%' });
    expect(bar('/auth/login')).toHaveClass('bg-red-500');

    expect(card('/jobs')).toHaveTextContent('150 / 200 used');
    expect(bar('/jobs')).toHaveStyle({ width: '75%' });
    expect(bar('/jobs')).toHaveClass('bg-yellow-500');

    expect(card('/users')).toHaveTextContent('1 / 1000 used');
    expect(bar('/users')).toHaveStyle({ width: '0%' });
    expect(bar('/users')).toHaveClass('bg-green-500');
  });

  it('resets one endpoint, shows progress on its button, then reloads the limits', async () => {
    vi.mocked(fetchRateLimits).mockResolvedValue(limits);
    const reset = deferred<void>();
    vi.mocked(resetRateLimit).mockReturnValue(reset.promise);

    const { user } = renderWithProviders(<RateLimits />);
    await screen.findByText('/jobs');

    const jobsCard = card('/jobs');
    await user.click(jobsCard.querySelector('button') as HTMLButtonElement);

    expect(vi.mocked(resetRateLimit).mock.calls[0][0]).toBe('/jobs');
    expect(await within(jobsCard).findByRole('button', { name: 'Resetting…' })).toBeDisabled();
    expect(fetchRateLimits).toHaveBeenCalledTimes(1);

    vi.mocked(fetchRateLimits).mockResolvedValue(
      limits.map((rl) => (rl.endpoint === '/jobs' ? { ...rl, remaining: rl.limit } : rl)),
    );
    reset.resolve();

    await waitFor(() => expect(card('/jobs')).toHaveTextContent('0 / 200 used'));
    expect(fetchRateLimits).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Reset Limit' })).toHaveLength(3));
  });

  it('treats a zero limit as fully used and clamps out-of-range data, never showing NaN', async () => {
    vi.mocked(fetchRateLimits).mockResolvedValue([
      { endpoint: '/blocked', limit: 0, remaining: 0, resetsAt },
      { endpoint: '/stale', limit: 10, remaining: 12, resetsAt }, // more remaining than the limit
    ]);

    renderWithProviders(<RateLimits />);
    await screen.findByText('/blocked');

    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    expect(card('/blocked')).toHaveTextContent('100%');
    expect(bar('/blocked')).toHaveStyle({ width: '100%' });
    expect(bar('/blocked')).toHaveClass('bg-red-500');

    expect(card('/stale')).toHaveTextContent('0%');
    expect(bar('/stale')).toHaveStyle({ width: '0%' });
    expect(bar('/stale')).toHaveClass('bg-green-500');
  });

  it('shows reset progress only on the endpoints being reset', async () => {
    vi.mocked(fetchRateLimits).mockResolvedValue(limits);
    const reset = deferred<void>();
    vi.mocked(resetRateLimit).mockReturnValue(reset.promise);

    const { user } = renderWithProviders(<RateLimits />);
    await screen.findByText('/jobs');

    await user.click(within(card('/jobs')).getByRole('button', { name: 'Reset Limit' }));

    expect(await within(card('/jobs')).findByRole('button', { name: 'Resetting…' })).toBeDisabled();
    for (const other of ['/auth/login', '/users']) {
      expect(within(card(other)).getByRole('button', { name: 'Reset Limit' })).toBeEnabled();
    }
    reset.resolve();
  });

  it('explains a failed reset on that endpoint only, and clears it after a successful one', async () => {
    vi.mocked(fetchRateLimits).mockResolvedValue(limits);
    vi.mocked(resetRateLimit).mockRejectedValueOnce(new Error('Only admins can reset limits'));

    const { user } = renderWithProviders(<RateLimits />);
    await screen.findByText('/jobs');

    await user.click(within(card('/jobs')).getByRole('button', { name: 'Reset Limit' }));

    expect(await within(card('/jobs')).findByRole('alert')).toHaveTextContent('Only admins can reset limits');
    expect(within(card('/jobs')).getByRole('button', { name: 'Reset Limit' })).toBeEnabled();
    expect(within(card('/users')).queryByRole('alert')).not.toBeInTheDocument();

    vi.mocked(resetRateLimit).mockResolvedValueOnce(undefined);
    await user.click(within(card('/jobs')).getByRole('button', { name: 'Reset Limit' }));

    await waitFor(() => expect(within(card('/jobs')).queryByRole('alert')).not.toBeInTheDocument());
  });

  it('shows a spinner while loading, then the empty message', async () => {
    const pending = deferred<RateLimit[]>();
    vi.mocked(fetchRateLimits).mockReturnValue(pending.promise);

    const { container } = renderWithProviders(<RateLimits />);
    expect(container.querySelector('.animate-spin')).toBeInTheDocument();

    pending.resolve([]);

    expect(await screen.findByText('No rate limit data available.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows an error banner when the limits fail to load', async () => {
    vi.mocked(fetchRateLimits).mockRejectedValue(new Error('Network Error'));

    renderWithProviders(<RateLimits />);

    expect(await screen.findByText('Failed to load rate limits')).toBeInTheDocument();
    expect(screen.getByText('Network Error')).toBeInTheDocument();
  });
});
