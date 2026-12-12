import { useQuery, useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { fetchJobs, retryJob } from '../api/client';

export function useJobs(status?: string) {
  return useQuery({
    queryKey: ['jobs', status],
    queryFn: () => fetchJobs(status),
    refetchInterval: 15000,
  });
}

const RETRY_JOB_KEY = ['retryJob'];

/** IDs of every job whose retry request is still in flight. */
export function usePendingRetries(): string[] {
  return useMutationState({
    filters: { mutationKey: RETRY_JOB_KEY, status: 'pending' },
    select: (mutation) => mutation.state.variables as string,
  });
}

export function useRetryJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: RETRY_JOB_KEY,
    mutationFn: retryJob,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });
}
