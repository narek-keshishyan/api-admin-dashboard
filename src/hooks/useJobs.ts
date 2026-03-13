import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchJobs, retryJob } from '../api/client';

export function useJobs(status?: string) {
  return useQuery({
    queryKey: ['jobs', status],
    queryFn: () => fetchJobs(status),
    refetchInterval: 15000,
  });
}

export function useRetryJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: retryJob,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });
}
