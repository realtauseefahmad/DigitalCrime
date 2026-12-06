import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, Search } from 'lucide-react';
import { api } from '@/services/api';
import type { CaseItem, TimelineEventItem } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, getStatusVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

export const TimelinePage: React.FC = () => {
  const [caseId, setCaseId] = useState('');
  const [severity, setSeverity] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const { data: casesData } = useQuery({
    queryKey: ['cases-dropdown'],
    queryFn: async () => (await api.get('/cases', { params: { per_page: 100 } })).data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['timeline-events', caseId, severity, search, dateFrom, dateTo, page],
    queryFn: async () =>
      (
        await api.get('/logs/timeline', {
          params: {
            case_id: caseId || undefined,
            severity: severity || undefined,
            search: search || undefined,
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
            page,
            per_page: 40,
          },
        })
      ).data,
  });

  const cases: CaseItem[] = casesData?.items || [];
  const events: TimelineEventItem[] = data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Investigation Timeline"
        subtitle="Chronological reconstruction of parsed system and security events."
      />

      <div className="dca-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={caseId}
          onChange={(e) => {
            setCaseId(e.target.value);
            setPage(1);
          }}
          className="dca-input"
        >
          <option value="">All Cases</option>
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              {c.case_number}
            </option>
          ))}
        </select>

        <select
          value={severity}
          onChange={(e) => {
            setSeverity(e.target.value);
            setPage(1);
          }}
          className="dca-input"
        >
          <option value="">All Severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="INFO">Info</option>
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search events..."
            className="dca-input pl-9"
          />
        </div>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="dca-input text-xs"
          title="From Date"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="dca-input text-xs"
          title="To Date"
        />
      </div>

      {isLoading ? (
        <div className="dca-card p-8 text-center text-sm text-[#94A3B8]">Loading timeline...</div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No Timeline Events"
          description="Upload and parse log files in Log Analysis to populate chronological investigation events."
        />
      ) : (
        <div className="dca-card p-6 space-y-4">
          <div className="relative border-l-2 border-[#1E2942] pl-6 space-y-5">
            {events.map((ev) => (
              <div key={ev.id} className="relative">
                <span className="w-3 h-3 rounded-full bg-[#8B5CF6] border-2 border-[#080B16] absolute -left-[31px] top-1.5" />
                <div className="p-3.5 rounded-lg bg-[#101629] border border-[#1E2942] space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#06B6D4]">
                        {new Date(ev.event_timestamp).toLocaleString()}
                      </span>
                      <Badge variant="purple">{ev.event_type}</Badge>
                      <span className="text-xs text-[#94A3B8]">Source: {ev.source}</span>
                    </div>
                    <Badge variant={getStatusVariant(ev.severity)}>{ev.severity}</Badge>
                  </div>
                  <p className="text-xs text-[#F8FAFC] font-mono break-all">{ev.description}</p>
                </div>
              </div>
            ))}
          </div>

          {data?.pages > 1 && (
            <div className="flex justify-between items-center pt-2 text-xs text-[#94A3B8]">
              <span>
                Page {data.page} of {data.pages} ({data.total} events)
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
