import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message || error.message || 'An unexpected error occurred';
    console.error('[API Error]', message);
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
