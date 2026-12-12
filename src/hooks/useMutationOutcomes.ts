import { useMutationState, type MutationKey } from '@tanstack/react-query';

export interface MutationOutcome {
  status: 'idle' | 'pending' | 'success' | 'error';
  error: Error | null;
}

/**
 * For mutations that act on one row at a time (retry this job, reset that
 * endpoint), the outcome of the latest request per row, keyed by the
 * mutation's variables. A new request for a row replaces its old outcome,
 * so retrying clears a previous error.
 */
export function useMutationOutcomes(mutationKey: MutationKey): Map<string, MutationOutcome> {
  const states = useMutationState({
    filters: { mutationKey },
    select: (mutation) => ({
      id: mutation.state.variables as string,
      status: mutation.state.status,
      error: mutation.state.error as Error | null,
      submittedAt: mutation.state.submittedAt,
    }),
  });

  const latest = new Map<string, MutationOutcome & { submittedAt: number }>();
  for (const s of states) {
    const prev = latest.get(s.id);
    if (!prev || s.submittedAt >= prev.submittedAt) latest.set(s.id, s);
  }
  return latest;
}
