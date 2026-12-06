import React from 'react';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Workspace Settings"
        subtitle="Account security profile, assigned permissions, and forensic environment details."
      />

      <div className="dca-card p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">Investigator Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-[#64748B]">Full Name</p>
            <p className="text-[#F8FAFC] font-medium mt-1">{user?.full_name}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Username</p>
            <p className="text-[#06B6D4] font-mono mt-1">@{user?.username}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Email</p>
            <p className="text-[#F8FAFC] mt-1">{user?.email}</p>
          </div>
          <div>
            <p className="text-[#64748B]">Assigned Role</p>
            <div className="mt-1">
              <Badge variant="purple">{user?.role}</Badge>
            </div>
          </div>
        </div>
      </div>

      <div className="dca-card p-6 space-y-3">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">Active Permissions</h2>
        <div className="flex flex-wrap gap-2">
          {user?.permissions.map((p) => (
            <Badge key={p} variant="cyan">
              {p}
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
};
