import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fetchDashboardMetrics, type DashboardMetrics } from '../api/client';
import { deferred, renderWithProviders } from '../test/utils';
import Dashboard from './Dashboard';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/client')>()),
  fetchDashboardMetrics: vi.fn(),
}));

const metrics: DashboardMetrics = {
  totalUsers: 1284,
  activeJobs: 17,
  failedJobs: 3,
  rateLimitBreaches: 42,
  uptimePercent: 99.95,
  avgResponseMs: 118,
};

/** The value a metric Card shows sits right after its title. */
function cardValue(title: string) {
  return screen.getByText(title).nextElementSibling?.textContent;
}

describe('Dashboard page', () => {
  it('shows a spinner while loading, then all six metric cards with units', async () => {
    const request = deferred<DashboardMetrics>();
    vi.mocked(fetchDashboardMetrics).mockReturnValue(request.promise);

    const { container } = renderWithProviders(<Dashboard />);
    expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    expect(screen.queryByText('Total Users')).not.toBeInTheDocument();

    request.resolve(metrics);

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(container.querySelector('.animate-spin')).not.toBeInTheDocument();
    expect(cardValue('Total Users')).toBe('1284');
    expect(cardValue('Active Jobs')).toBe('17');
    expect(cardValue('Failed Jobs')).toBe('3');
    expect(cardValue('Rate Limit Breaches')).toBe('42');
    expect(cardValue('Uptime')).toBe('99.95%');
    expect(cardValue('Avg Response Time')).toBe('118ms');
  });

  it('shows an error banner with the error message when the request fails', async () => {
    vi.mocked(fetchDashboardMetrics).mockRejectedValue(new Error('Request failed with status code 502'));

    renderWithProviders(<Dashboard />);

    expect(await screen.findByText('Failed to load dashboard metrics')).toBeInTheDocument();
    expect(screen.getByText('Request failed with status code 502')).toBeInTheDocument();
    expect(screen.queryByText('Total Users')).not.toBeInTheDocument();
  });
});
