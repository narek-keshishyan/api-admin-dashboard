import { useState } from 'react';
import { useJobs, useRetryJob, useRetryOutcomes } from '../hooks/useJobs';
import Table, { Column } from '../components/Table';
import { Job } from '../api/client';

const statusOptions = ['all', 'pending', 'running', 'completed', 'failed'] as const;

const statusColors: Record<Job['status'], string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  running: 'bg-blue-100 text-blue-800',
  completed: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
};

export default function Jobs() {
  const [filter, setFilter] = useState<string>('all');
  const { data: jobs, isLoading, isError, error } = useJobs(filter);
  const retryMutation = useRetryJob();
  const retryOutcomes = useRetryOutcomes();

  const columns: Column<Job>[] = [
    { header: 'ID', accessor: 'id' },
    { header: 'Name', accessor: 'name' },
    {
      header: 'Status',
      accessor: (row) => (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusColors[row.status]}`}>
          {row.status}
        </span>
      ),
    },
    { header: 'Created', accessor: (row) => new Date(row.createdAt).toLocaleString() },
    { header: 'Updated', accessor: (row) => new Date(row.updatedAt).toLocaleString() },
    {
      header: 'Actions',
      accessor: (row) => {
        if (row.status !== 'failed') return null;
        const outcome = retryOutcomes.get(row.id);
        const retrying = outcome?.status === 'pending';
        return (
          <div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                retryMutation.mutate(row.id);
              }}
              disabled={retrying}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {retrying ? 'Retrying…' : 'Retry'}
            </button>
            {outcome?.status === 'error' && (
              <p role="alert" className="mt-1 max-w-xs text-xs text-red-600">
                {outcome.error?.message || 'Retry failed'}
              </p>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Background Jobs</h1>

        <div className="flex gap-2">
          {statusOptions.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                filter === s
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-600">
          <p className="font-semibold">Failed to load jobs</p>
          <p className="mt-1 text-sm">{(error as Error).message}</p>
        </div>
      )}

      {!isLoading && !isError && (
        <Table columns={columns} data={jobs ?? []} keyExtractor={(row) => row.id} emptyMessage="No jobs found." />
      )}
    </div>
  );
}
