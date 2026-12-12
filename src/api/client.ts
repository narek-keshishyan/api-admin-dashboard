import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

/**
 * The human-readable message in an error response body, if any. NestJS sends
 * `message` as a string, or as an array of strings for validation errors.
 */
function serverMessage(data: unknown): string | undefined {
  const message = (data as { message?: unknown } | null | undefined)?.message;
  if (typeof message === 'string' && message.trim()) return message.trim();
  if (Array.isArray(message)) {
    const parts = message.filter((m): m is string => typeof m === 'string' && m.trim() !== '');
    if (parts.length) return parts.join('; ');
  }
  return undefined;
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const fromServer = serverMessage(error.response?.data);
    // Surface the server's explanation (e.g. "Too many requests") instead of
    // axios's generic "Request failed with status code 429".
    if (fromServer) error.message = fromServer;
    console.error('[API Error]', error.message || 'An unexpected error occurred');
    return Promise.reject(error);
  },
);

export interface Job {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
  error?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  lastLogin: string;
}

export interface RateLimit {
  endpoint: string;
  limit: number;
  remaining: number;
  resetsAt: string;
}

export interface DashboardMetrics {
  totalUsers: number;
  activeJobs: number;
  failedJobs: number;
  rateLimitBreaches: number;
  uptimePercent: number;
  avgResponseMs: number;
}

export const fetchDashboardMetrics = async (): Promise<DashboardMetrics> => {
  const { data } = await apiClient.get<DashboardMetrics>('/dashboard/metrics');
  return data;
};

export const fetchJobs = async (status?: string): Promise<Job[]> => {
  const params = status && status !== 'all' ? { status } : {};
  const { data } = await apiClient.get<Job[]>('/jobs', { params });
  return data;
};

export const retryJob = async (jobId: string): Promise<Job> => {
  const { data } = await apiClient.post<Job>(`/jobs/${jobId}/retry`);
  return data;
};

export const fetchUsers = async (): Promise<User[]> => {
  const { data } = await apiClient.get<User[]>('/users');
  return data;
};

export const fetchUserById = async (userId: string): Promise<User> => {
  const { data } = await apiClient.get<User>(`/users/${userId}`);
  return data;
};

export const fetchRateLimits = async (): Promise<RateLimit[]> => {
  const { data } = await apiClient.get<RateLimit[]>('/rate-limits');
  return data;
};

export const resetRateLimit = async (endpoint: string): Promise<void> => {
  await apiClient.post('/rate-limits/reset', { endpoint });
};

export default apiClient;
