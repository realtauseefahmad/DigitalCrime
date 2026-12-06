import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, Plus, Search, Archive, Eye } from 'lucide-react';
import { api } from '@/services/api';
import type { CaseItem } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, getStatusVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

export const CasesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['cases', search, status, priority, includeArchived, page],
    queryFn: async () =>
      (
        await api.get('/cases', {
          params: { search, status, priority, include_archived: includeArchived, page, per_page: 15 },
        })
      ).data,
  });

  const archiveMutation = useMutation({
    mutationFn: async (caseId: number) => api.post(`/cases/${caseId}/archive`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cases'] }),
  });

  const cases: CaseItem[] = data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investigation Cases"
        subtitle="Manage active digital forensic investigations, priorities, and team assignments."
        actions={
          <Link to="/cases/new" className="dca-btn-primary">
            <Plus className="w-4 h-4" />
            Create Case
          </Link>
        }
      />

      {/* Filter Bar */}
      <div className="dca-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by case ID, title, or description..."
            className="dca-input pl-9"
          />
        </div>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="dca-input w-auto min-w-[140px]"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="UNDER_REVIEW">Under Review</option>
          <option value="CLOSED">Closed</option>
        </select>

        <select
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value);
            setPage(1);
          }}
          className="dca-input w-auto min-w-[140px]"
        >
          <option value="">All Priorities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>

        <label className="flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer px-2">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="rounded border-[#1E2942] bg-[#101629] text-[#8B5CF6]"
          />
          Show Archived
        </label>
      </div>

      {/* Cases Table */}
      {isLoading ? (
        <div className="dca-card p-8 text-center text-sm text-[#94A3B8]">Loading cases...</div>
      ) : cases.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No Investigation Cases Found"
          description="Create a new investigation case or adjust your search filters."
          action={
            <Link to="/cases/new" className="dca-btn-primary">
              <Plus className="w-4 h-4" /> Create First Case
            </Link>
          }
        />
      ) : (
        <div className="dca-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#1E2942] bg-[#101629] text-xs uppercase tracking-wider text-[#94A3B8]">
                  <th className="py-3.5 px-4">Case ID</th>
                  <th className="py-3.5 px-4">Title</th>
                  <th className="py-3.5 px-4">Lead Investigator</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Evidence / Alerts</th>
                  <th className="py-3.5 px-4">Updated</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2942]">
                {cases.map((c) => (
                  <tr key={c.id} className="hover:bg-[#101629]/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs text-[#06B6D4]">{c.case_number}</td>
                    <td className="py-3.5 px-4 font-medium text-[#F8FAFC]">
                      <Link to={`/cases/${c.id}`} className="hover:text-[#A78BFA]">
                        {c.title}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#94A3B8]">
                      {c.lead_investigator?.full_name || 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={getStatusVariant(c.priority)}>{c.priority}</Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={getStatusVariant(c.status)}>{c.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#94A3B8]">
                      {c.evidence_count ?? 0} files · {c.alert_count ?? 0} alerts
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B]">
                      {new Date(c.updated_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <Link
                        to={`/cases/${c.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#101629] border border-[#1E2942] text-xs text-[#F8FAFC] hover:border-[#8B5CF6]"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </Link>
                      {!c.is_archived && (
                        <button
                          type="button"
                          onClick={() => archiveMutation.mutate(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#101629] border border-[#1E2942] text-xs text-[#94A3B8] hover:text-[#F59E0B]"
                          title="Archive Case"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data?.pages > 1 && (
            <div className="px-4 py-3 border-t border-[#1E2942] flex items-center justify-between text-xs text-[#94A3B8]">
              <span>
                Page {data.page} of {data.pages} ({data.total} total)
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
