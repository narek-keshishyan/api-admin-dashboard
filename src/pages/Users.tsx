import { useState } from 'react';
import { useUsers, useUser } from '../hooks/useUsers';
import Table, { Column } from '../components/Table';
import Card from '../components/Card';
import { User } from '../api/client';

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="absolute right-4 top-4 rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
      aria-label="Close"
    >
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  );
}

export default function Users() {
  const { data: users, isLoading, isError, error } = useUsers();
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const {
    data: userDetail,
    isLoading: isDetailLoading,
    isError: isDetailError,
    error: detailError,
  } = useUser(selectedUserId ?? '');
  const closeDetails = () => setSelectedUserId(null);

  const columns: Column<User>[] = [
    { header: 'ID', accessor: 'id' },
    { header: 'Name', accessor: 'name' },
    { header: 'Email', accessor: 'email' },
    {
      header: 'Role',
      accessor: (row) => (
        <span className="inline-flex rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
          {row.role}
        </span>
      ),
    },
    { header: 'Created', accessor: (row) => new Date(row.createdAt).toLocaleString() },
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Users</h1>

      {/* User detail panel */}
      {selectedUserId && (
        <div className="mb-6">
          {isDetailLoading ? (
            <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white p-8">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
            </div>
          ) : isDetailError ? (
            <div className="relative rounded-2xl border border-red-200 bg-red-50 p-6 text-red-600">
              <CloseButton onClick={closeDetails} />
              <p className="font-semibold">Failed to load user details</p>
              <p className="mt-1 text-sm">{(detailError as Error).message}</p>
            </div>
          ) : userDetail ? (
            <Card title="User Details" className="relative">
              <CloseButton onClick={closeDetails} />
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm font-medium text-gray-500">Name</dt>
                  <dd className="mt-1 text-sm text-gray-900">{userDetail.name}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Email</dt>
                  <dd className="mt-1 text-sm text-gray-900">{userDetail.email}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Role</dt>
                  <dd className="mt-1 text-sm text-gray-900">{userDetail.role}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Last Login</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {new Date(userDetail.lastLogin).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Created At</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {new Date(userDetail.createdAt).toLocaleString()}
                  </dd>
                </div>
              </dl>
            </Card>
          ) : null}
        </div>
      )}

      {isLoading && (
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-600">
          <p className="font-semibold">Failed to load users</p>
          <p className="mt-1 text-sm">{(error as Error).message}</p>
        </div>
      )}

      {!isLoading && !isError && (
        <Table
          columns={columns}
          data={users ?? []}
          keyExtractor={(row) => row.id}
          onRowClick={(row) => setSelectedUserId(row.id)}
          emptyMessage="No users found."
        />
      )}
    </div>
  );
}
