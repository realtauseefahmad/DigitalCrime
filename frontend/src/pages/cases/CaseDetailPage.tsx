import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, UserPlus, FileText, HardDrive, History } from 'lucide-react';
import { api } from '@/services/api';
import type { CaseItem, EvidenceItem, User, AuditLogItem } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, getStatusVariant } from '@/components/ui/Badge';

export const CaseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState('');

  const { data: caseData, isLoading } = useQuery({
    queryKey: ['case', id],
    queryFn: async () => (await api.get(`/cases/${id}`)).data.case as CaseItem,
  });

  const { data: evidenceData } = useQuery({
    queryKey: ['case-evidence', id],
    queryFn: async () => (await api.get('/evidence', { params: { case_id: id } })).data,
  });

  const { data: historyData } = useQuery({
    queryKey: ['case-history', id],
    queryFn: async () => (await api.get(`/cases/${id}/history`)).data,
  });

  const { data: usersData } = useQuery({
    queryKey: ['users-roster'],
    queryFn: async () => (await api.get('/users')).data,
  });

  const updateMutation = useMutation({
    mutationFn: async (patch: Record<string, unknown>) => api.patch(`/cases/${id}`, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case', id] });
      queryClient.invalidateQueries({ queryKey: ['case-history', id] });
    },
  });

  const assignMutation = useMutation({
    mutationFn: async (userId: number) =>
      api.post(`/cases/${id}/members`, { user_id: userId, access_level: 'INVESTIGATOR' }),
    onSuccess: () => {
      setSelectedUserId('');
      queryClient.invalidateQueries({ queryKey: ['case', id] });
      queryClient.invalidateQueries({ queryKey: ['case-history', id] });
    },
  });

  if (isLoading || !caseData) {
    return <div className="dca-card p-8 text-sm text-[#94A3B8]">Loading case details...</div>;
  }

  const evidenceItems: EvidenceItem[] = evidenceData?.items || [];
  const historyItems: AuditLogItem[] = historyData?.items || [];
  const users: User[] = usersData?.items || [];

  return (
    <div className="space-y-6">
      <Link to="/cases" className="inline-flex items-center gap-2 text-xs text-[#94A3B8] hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Back to Cases
      </Link>

      <PageHeader
        title={`${caseData.case_number} — ${caseData.title}`}
        subtitle={caseData.description || 'No case description provided.'}
        actions={
          <div className="flex items-center gap-3">
            <select
              value={caseData.status}
              onChange={(e) => updateMutation.mutate({ status: e.target.value })}
              className="dca-input w-auto text-xs py-2"
            >
              <option value="OPEN">OPEN</option>
              <option value="IN_PROGRESS">IN PROGRESS</option>
              <option value="UNDER_REVIEW">UNDER REVIEW</option>
              <option value="CLOSED">CLOSED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
            <select
              value={caseData.priority}
              onChange={(e) => updateMutation.mutate({ priority: e.target.value })}
              className="dca-input w-auto text-xs py-2"
            >
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
            <Link to={`/reports?case_id=${caseData.id}`} className="dca-btn-primary text-xs">
              <FileText className="w-4 h-4" /> Generate Report
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Evidence Panel */}
        <div className="lg:col-span-2 dca-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#06B6D4]" />
              Case Evidence ({evidenceItems.length})
            </h2>
            <Link to={`/evidence?case_id=${caseData.id}`} className="text-xs text-[#06B6D4] hover:underline">
              Upload Evidence
            </Link>
          </div>

          {evidenceItems.length === 0 ? (
            <p className="text-sm text-[#94A3B8]">No evidence uploaded to this case yet.</p>
          ) : (
            <div className="space-y-2.5">
              {evidenceItems.map((ev) => (
                <Link
                  key={ev.id}
                  to={`/evidence/${ev.id}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#101629] border border-[#1E2942] hover:border-[#8B5CF6]/50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F8FAFC] truncate">{ev.original_filename}</p>
                    <p className="text-xs font-mono text-[#64748B] truncate">
                      {ev.evidence_uid} · {ev.sha256_hash ? ev.sha256_hash.slice(0, 20) + '...' : 'Hashing...'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {ev.extension_mismatch && <Badge variant="danger">Mismatch</Badge>}
                    {ev.is_duplicate && <Badge variant="warning">Duplicate</Badge>}
                    <Badge variant={getStatusVariant(ev.analysis_status)}>{ev.analysis_status}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Team & Collaboration Panel */}
        <div className="dca-card p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#8B5CF6]" />
            Assigned Investigators
          </h2>
          <div className="space-y-2">
            {caseData.members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-[#101629] border border-[#1E2942]"
              >
                <div>
                  <p className="text-xs font-medium text-[#F8FAFC]">{m.user?.full_name}</p>
                  <p className="text-[11px] text-[#64748B]">@{m.user?.username}</p>
                </div>
                <Badge variant="purple">{m.access_level}</Badge>
              </div>
            ))}
          </div>

          {caseData.collaboration_enabled && (
            <div className="pt-3 border-t border-[#1E2942] flex gap-2">
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="dca-input text-xs py-2"
              >
                <option value="">Assign investigator...</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.role})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedUserId || assignMutation.isPending}
                onClick={() => assignMutation.mutate(Number(selectedUserId))}
                className="dca-btn-primary text-xs px-3"
              >
                Add
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Case Activity History */}
      <div className="dca-card p-6">
        <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-[#06B6D4]" />
          Case Activity History
        </h2>
        {historyItems.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">No activity history recorded.</p>
        ) : (
          <div className="space-y-2">
            {historyItems.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between text-xs p-2.5 rounded bg-[#101629] border border-[#1E2942]"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[#06B6D4]">{h.action}</span>
                  <span className="text-[#94A3B8]">by {h.user_full_name}</span>
                </div>
                <span className="font-mono text-[#64748B]">
                  {new Date(h.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
