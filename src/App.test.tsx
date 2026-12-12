import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchDashboardMetrics, fetchJobs, fetchRateLimits, fetchUsers } from './api/client';
import App from './App';
import { createTestQueryClient } from './test/utils';

vi.mock('./api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api/client')>()),
  fetchDashboardMetrics: vi.fn(),
  fetchJobs: vi.fn(),
  fetchUsers: vi.fn(),
  fetchRateLimits: vi.fn(),
}));

// App owns its BrowserRouter, so drive it through jsdom's real history API.
function renderAppAt(path: string) {
  window.history.pushState({}, '', path);
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <App />
    </QueryClientProvider>,
  );
  return { user };
}

beforeEach(() => {
  vi.mocked(fetchDashboardMetrics).mockResolvedValue({
    totalUsers: 2,
    activeJobs: 1,
    failedJobs: 0,
    rateLimitBreaches: 0,
    uptimePercent: 100,
    avgResponseMs: 50,
  });
  vi.mocked(fetchJobs).mockResolvedValue([]);
  vi.mocked(fetchUsers).mockResolvedValue([]);
  vi.mocked(fetchRateLimits).mockResolvedValue([]);
});

afterEach(() => {
  window.history.pushState({}, '', '/');
});

describe('App routing', () => {
  it('opens the page for a deep link, then moves between all four pages through the navbar', async () => {
    const { user } = renderAppAt('/rate-limits');
    expect(await screen.findByRole('heading', { name: 'Rate Limits' })).toBeInTheDocument();
    expect(fetchRateLimits).toHaveBeenCalled();
    expect(fetchDashboardMetrics).not.toHaveBeenCalled();

    await user.click(screen.getByRole('link', { name: 'Dashboard' }));
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');

    await user.click(screen.getByRole('link', { name: 'Jobs' }));
    expect(await screen.findByRole('heading', { name: 'Background Jobs' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/jobs');

    await user.click(screen.getByRole('link', { name: 'Users' }));
    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/users');

    await user.click(screen.getByRole('link', { name: 'Rate Limits' }));
    expect(await screen.findByRole('heading', { name: 'Rate Limits' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'API Admin' }));
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
  });
});
