import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchRateLimits, resetRateLimit, RateLimit } from '../api/client';
import Card from '../components/Card';
import { useMutationOutcomes } from '../hooks/useMutationOutcomes';

export default function RateLimits() {
  const queryClient = useQueryClient();
  const { data: rateLimits, isLoading, isError, error } = useQuery({
    queryKey: ['rate-limits'],
    queryFn: fetchRateLimits,
    refetchInterval: 15000,
  });

  const resetMutation = useMutation({
    mutationKey: ['resetRateLimit'],
    mutationFn: resetRateLimit,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rate-limits'] });
    },
  });

  // Latest reset outcome per endpoint (several can run at once).
  const resetOutcomes = useMutationOutcomes(['resetRateLimit']);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-600">
        <p className="font-semibold">Failed to load rate limits</p>
        <p className="mt-1 text-sm">{(error as Error).message}</p>
      </div>
    );
  }

  // A limit of 0 allows no requests, so it counts as fully used. Clamp to
  // 0–100 so stale or inconsistent data can't produce a negative or >100% bar.
  const usagePercent = (rl: RateLimit) => {
    if (rl.limit <= 0) return 100;
    const percent = Math.round(((rl.limit - rl.remaining) / rl.limit) * 100);
    return Math.min(100, Math.max(0, percent));
  };

  const barColor = (percent: number) => {
    if (percent >= 90) return 'bg-red-500';
    if (percent >= 70) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Rate Limits</h1>

      {(!rateLimits || rateLimits.length === 0) && (
        <p className="text-gray-400">No rate limit data available.</p>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rateLimits?.map((rl) => {
          const percent = usagePercent(rl);
          const outcome = resetOutcomes.get(rl.endpoint);
          const resetting = outcome?.status === 'pending';
          return (
            <Card key={rl.endpoint} title={rl.endpoint} subtitle={`Resets at ${new Date(rl.resetsAt).toLocaleTimeString()}`}>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">
                    {rl.limit - rl.remaining} / {rl.limit} used
                  </span>
                  <span className="font-semibold text-gray-700">{percent}%</span>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
                  <div
                    className={`h-full rounded-full transition-all ${barColor(percent)}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <button
                  onClick={() => resetMutation.mutate(rl.endpoint)}
                  disabled={resetting}
                  className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
                >
                  {resetting ? 'Resetting…' : 'Reset Limit'}
                </button>
                {outcome?.status === 'error' && (
                  <p role="alert" className="text-sm text-red-600">
                    {outcome.error?.message || 'Reset failed'}
                  </p>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
