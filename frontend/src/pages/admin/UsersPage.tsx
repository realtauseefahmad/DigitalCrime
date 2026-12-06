import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { User } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, getStatusVariant } from '@/components/ui/Badge';

export const UsersPage: React.FC = () => {
  const queryClient = useQueryClient();

  const { data: usersData, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => (await api.get('/users')).data,
  });

  const { data: rolesData } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: async () => (await api.get('/roles')).data,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, patch }: { id: number; patch: Record<string, unknown> }) =>
      api.patch(`/users/${id}`, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  const users: User[] = usersData?.items || [];
  const roles: { id: number; name: string }[] = rolesData?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management & RBAC"
        subtitle="Manage investigator accounts, role assignments, and account activation status."
      />

      {isLoading ? (
        <div className="dca-card p-8 text-center text-sm text-[#94A3B8]">Loading users...</div>
      ) : (
        <div className="dca-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#1E2942] bg-[#101629] text-xs uppercase tracking-wider text-[#94A3B8]">
                  <th className="py-3 px-4">Investigator</th>
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2942]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#101629]/70">
                    <td className="py-3 px-4 font-medium text-[#F8FAFC]">{u.full_name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#06B6D4]">@{u.username}</td>
                    <td className="py-3 px-4 text-xs text-[#94A3B8]">{u.email}</td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          updateMutation.mutate({ id: u.id, patch: { role: e.target.value } })
                        }
                        className="dca-input py-1 px-2 text-xs w-auto"
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.name}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={getStatusVariant(u.is_active ? 'ACTIVE' : 'FAILED')}>
                        {u.is_active ? 'ACTIVE' : 'DISABLED'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          updateMutation.mutate({ id: u.id, patch: { is_active: !u.is_active } })
                        }
                        className="dca-btn-secondary py-1 px-3 text-xs"
                      >
                        {u.is_active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
