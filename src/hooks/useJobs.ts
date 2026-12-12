import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchJobs, retryJob } from '../api/client';
import { useMutationOutcomes } from './useMutationOutcomes';

export function useJobs(status?: string) {
  return useQuery({
    queryKey: ['jobs', status],
    queryFn: () => fetchJobs(status),
    refetchInterval: 15000,
  });
}

const RETRY_JOB_KEY = ['retryJob'];

/** The latest retry outcome per job ID: in flight, failed (with the error), or done. */
export function useRetryOutcomes() {
  return useMutationOutcomes(RETRY_JOB_KEY);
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
