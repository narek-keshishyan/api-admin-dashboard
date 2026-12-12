import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient, {
  fetchDashboardMetrics,
  fetchJobs,
  fetchRateLimits,
  fetchUserById,
  fetchUsers,
  resetRateLimit,
  retryJob,
} from './client';

/**
 * Replace axios's transport with a stub so requests go through the real
 * instance (base URL, headers, interceptors) without touching the network.
 */
function stubTransport(respond: (config: InternalAxiosRequestConfig) => unknown = () => ({})) {
  const adapter = vi.fn(async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => ({
    data: respond(config),
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  }));
  apiClient.defaults.adapter = adapter;
  return adapter;
}

function failTransport(status: number, data: unknown, message = `Request failed with status code ${status}`) {
  const adapter = vi.fn(async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const response: AxiosResponse = { data, status, statusText: 'Error', headers: {}, config };
    throw new AxiosError(message, AxiosError.ERR_BAD_RESPONSE, config, null, response);
  });
  apiClient.defaults.adapter = adapter;
  return adapter;
}

const originalAdapter = apiClient.defaults.adapter;

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

describe('apiClient configuration', () => {
  it('falls back to http://localhost:8000/api when VITE_API_BASE_URL is unset or empty', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    vi.resetModules();
    const { default: client } = await import('./client');
    expect(client.defaults.baseURL).toBe('http://localhost:8000/api');
  });

  it('uses VITE_API_BASE_URL when it is set', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://admin.example.test/v2');
    vi.resetModules();
    const { default: client } = await import('./client');
    expect(client.defaults.baseURL).toBe('https://admin.example.test/v2');
  });

  it('sends JSON with a 10s timeout and attaches no auth header', async () => {
    const adapter = stubTransport(() => []);
    await fetchUsers();

    const config = adapter.mock.calls[0][0];
    const headers = AxiosHeaders.from(config.headers);
    expect(config.timeout).toBe(10000);
    expect(headers.get('Content-Type')).toBe('application/json');
    // client.ts has no request interceptor: no token is read or sent.
    expect(headers.has('Authorization')).toBe(false);
  });
});

describe('endpoint functions', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('fetchJobs sends ?status= only for a concrete status, never for "all" or no filter', async () => {
    const jobs = [{ id: 'j1', name: 'send-email', status: 'failed' }];
    const adapter = stubTransport(() => jobs);

    await expect(fetchJobs('failed')).resolves.toEqual(jobs);
    await fetchJobs('all');
    await fetchJobs();

    expect(adapter.mock.calls.map(([c]) => [c.method, c.url, c.params])).toEqual([
      ['get', '/jobs', { status: 'failed' }],
      ['get', '/jobs', {}],
      ['get', '/jobs', {}],
    ]);
  });

  it('retryJob POSTs to /jobs/:id/retry; resetRateLimit POSTs the endpoint as JSON', async () => {
    const adapter = stubTransport((config) => (config.url?.endsWith('/retry') ? { id: 'j-42', status: 'pending' } : ''));

    await expect(retryJob('j-42')).resolves.toEqual({ id: 'j-42', status: 'pending' });
    await expect(resetRateLimit('/auth/login')).resolves.toBeUndefined();

    const [[retryConfig], [resetConfig]] = adapter.mock.calls;
    expect([retryConfig.method, retryConfig.url]).toEqual(['post', '/jobs/j-42/retry']);
    expect([resetConfig.method, resetConfig.url]).toEqual(['post', '/rate-limits/reset']);
    expect(JSON.parse(resetConfig.data as string)).toEqual({ endpoint: '/auth/login' });
  });

  it('GET helpers hit the documented paths and unwrap response.data', async () => {
    const adapter = stubTransport((config) => ({ path: config.url }));

    await expect(fetchDashboardMetrics()).resolves.toEqual({ path: '/dashboard/metrics' });
    await expect(fetchUsers()).resolves.toEqual({ path: '/users' });
    await expect(fetchUserById('u-7')).resolves.toEqual({ path: '/users/u-7' });
    await expect(fetchRateLimits()).resolves.toEqual({ path: '/rate-limits' });
    expect(adapter.mock.calls.map(([c]) => c.method)).toEqual(['get', 'get', 'get', 'get']);
  });
});

describe('response error interceptor', () => {
  it("puts the server's message on the rejected axios error, so pages can show it", async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    failTransport(429, { message: 'Too many requests for /jobs' });

    const err = await fetchJobs().catch((e: unknown) => e);

    expect(err).toBeInstanceOf(AxiosError);
    expect((err as AxiosError).response?.status).toBe(429);
    expect((err as AxiosError).message).toBe('Too many requests for /jobs');
    expect(consoleError).toHaveBeenCalledWith('[API Error]', 'Too many requests for /jobs');
  });

  it('joins NestJS-style validation messages (an array) into one readable line', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    failTransport(400, {
      statusCode: 400,
      message: ['email must be an email', 'name should not be empty'],
      error: 'Bad Request',
    });

    await expect(fetchUsers()).rejects.toThrow('email must be an email; name should not be empty');
  });

  it('ignores a message that is empty or not text', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    failTransport(500, { message: '   ' });
    await expect(fetchUsers()).rejects.toThrow('Request failed with status code 500');

    failTransport(500, { message: { nested: true } });
    await expect(fetchUsers()).rejects.toThrow('Request failed with status code 500');

    failTransport(400, { message: [] });
    await expect(fetchUsers()).rejects.toThrow('Request failed with status code 400');
  });

  it('falls back to the axios message, then to a generic one, when the body has no message', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    failTransport(500, '<html>Internal Server Error</html>');
    await expect(fetchUsers()).rejects.toThrow('Request failed with status code 500');
    expect(consoleError).toHaveBeenLastCalledWith('[API Error]', 'Request failed with status code 500');

    failTransport(503, null, '');
    await expect(fetchRateLimits()).rejects.toBeInstanceOf(AxiosError);
    expect(consoleError).toHaveBeenLastCalledWith('[API Error]', 'An unexpected error occurred');
  });
});
