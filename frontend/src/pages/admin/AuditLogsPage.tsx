import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { AuditLogItem } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, getStatusVariant } from '@/components/ui/Badge';

export const AuditLogsPage: React.FC = () => {
  const [action, setAction] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', action, resourceType, page],
    queryFn: async () =>
      (
        await api.get('/audit-logs', {
          params: {
            action: action || undefined,
            resource_type: resourceType || undefined,
            page,
            per_page: 25,
          },
        })
      ).data,
  });

  const logs: AuditLogItem[] = data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Forensic Audit Logs"
        subtitle="Immutable chain-of-custody and security event ledger."
      />

      <div className="dca-card p-4 flex flex-wrap gap-3">
        <input
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          placeholder="Filter by action (e.g., EVIDENCE_UPLOADED)..."
          className="dca-input flex-1 min-w-[220px]"
        />
        <select
          value={resourceType}
          onChange={(e) => {
            setResourceType(e.target.value);
            setPage(1);
          }}
          className="dca-input w-auto"
        >
          <option value="">All Resource Types</option>
          <option value="AUTH">Auth</option>
          <option value="CASE">Case</option>
          <option value="EVIDENCE">Evidence</option>
          <option value="LOG_FILE">Log File</option>
          <option value="ALERT">Alert</option>
          <option value="REPORT">Report</option>
          <option value="USER">User</option>
        </select>
      </div>

      {isLoading ? (
        <div className="dca-card p-8 text-center text-sm text-[#94A3B8]">Loading audit logs...</div>
      ) : (
        <div className="dca-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E2942] bg-[#101629] uppercase tracking-wider text-[#94A3B8]">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Resource</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2942]">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#101629]/70">
                    <td className="py-3 px-4 font-mono text-[#94A3B8]">
                      {new Date(l.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-[#F8FAFC]">{l.user_full_name}</td>
                    <td className="py-3 px-4 font-mono text-[#06B6D4]">{l.action}</td>
                    <td className="py-3 px-4 text-[#94A3B8]">
                      {l.resource_type} {l.resource_id ? `(${l.resource_id})` : ''}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#64748B]">{l.ip_address || '-'}</td>
                    <td className="py-3 px-4">
                      <Badge variant={getStatusVariant(l.status)}>{l.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data?.pages > 1 && (
            <div className="px-4 py-3 border-t border-[#1E2942] flex justify-between items-center text-xs text-[#94A3B8]">
              <span>
                Page {data.page} of {data.pages}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="dca-btn-secondary py-1 px-3 text-xs"
                >
                  Previous
                </button>
                <button
                  disabled={page >= data.pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="dca-btn-secondary py-1 px-3 text-xs"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
