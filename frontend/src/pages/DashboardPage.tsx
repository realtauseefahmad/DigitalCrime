import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  FolderKanban,
  Activity,
  CheckCircle2,
  HardDrive,
  Cpu,
  Clock,
  XCircle,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import { api } from '@/services/api';
import type { DashboardStats } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { Badge, getStatusVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

export const DashboardPage: React.FC = () => {
  const { data, isLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: async () => (await api.get('/dashboard/stats')).data,
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-[#151D32] rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-28 bg-[#151D32] rounded-xl border border-[#1E2942]" />
          ))}
        </div>
      </div>
    );
  }

  const stats = data?.stats || {
    total_cases: 0,
    active_investigations: 0,
    closed_cases: 0,
    total_evidence: 0,
    completed_analyses: 0,
    pending_analyses: 0,
    failed_analyses: 0,
    suspicious_indicators: 0,
    unreviewed_alerts: 0,
  };

  const statusDist = data?.charts?.case_status_distribution || {};
  const statusLabels = Object.keys(statusDist);
  const statusValues = Object.values(statusDist);

  const evidenceProc = data?.charts?.evidence_processing || {
    COMPLETED: 0,
    PENDING: 0,
    FAILED: 0,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Forensic Operations Dashboard"
        subtitle="Real-time case telemetry, evidence processing pipeline, and indicator triage."
        actions={
          <Link to="/cases/new" className="dca-btn-primary">
            <Plus className="w-4 h-4" />
            New Investigation Case
          </Link>
        }
      />

      {/* 8 Database-driven KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Cases" value={stats.total_cases} icon={FolderKanban} accent="purple" />
        <StatCard
          label="Active Investigations"
          value={stats.active_investigations}
          icon={Activity}
          accent="cyan"
        />
        <StatCard label="Closed Cases" value={stats.closed_cases} icon={CheckCircle2} accent="success" />
        <StatCard
          label="Total Evidence Files"
          value={stats.total_evidence}
          icon={HardDrive}
          accent="purple"
        />
        <StatCard
          label="Completed Analyses"
          value={stats.completed_analyses}
          icon={Cpu}
          accent="success"
        />
        <StatCard
          label="Pending Analyses"
          value={stats.pending_analyses}
          icon={Clock}
          accent="warning"
        />
        <StatCard
          label="Failed Analyses"
          value={stats.failed_analyses}
          icon={XCircle}
          accent="danger"
        />
        <StatCard
          label="Suspicious Indicators"
          value={stats.suspicious_indicators}
          icon={AlertTriangle}
          accent="warning"
          subtitle={`${stats.unreviewed_alerts} unreviewed leads`}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="dca-card p-6">
          <h2 className="text-sm font-semibold text-[#F8FAFC] mb-4">Case Status Distribution</h2>
          {statusLabels.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title="No Case Data Yet"
              description="Create your first investigation case to populate case status analytics."
            />
          ) : (
            <div className="h-64 flex items-center justify-center">
              <Doughnut
                data={{
                  labels: statusLabels,
                  datasets: [
                    {
                      data: statusValues,
                      backgroundColor: ['#8B5CF6', '#06B6D4', '#F59E0B', '#10B981', '#64748B'],
                      borderColor: '#151D32',
                      borderWidth: 2,
                    },
                  ],
                }}
                options={{
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: 'right', labels: { color: '#94A3B8', font: { size: 12 } } },
                  },
                }}
              />
            </div>
          )}
        </div>

        <div className="dca-card p-6">
          <h2 className="text-sm font-semibold text-[#F8FAFC] mb-4">Evidence Processing Pipeline</h2>
          <div className="h-64">
            <Bar
              data={{
                labels: ['Completed', 'Pending', 'Failed'],
                datasets: [
                  {
                    label: 'Evidence Items',
                    data: [
                      evidenceProc.COMPLETED || 0,
                      evidenceProc.PENDING || 0,
                      evidenceProc.FAILED || 0,
                    ],
                    backgroundColor: ['#10B981', '#F59E0B', '#EF4444'],
                    borderRadius: 6,
                  },
                ],
              }}
              options={{
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  x: { ticks: { color: '#94A3B8' }, grid: { color: '#1E2942' } },
                  y: {
                    beginAtZero: true,
                    ticks: { color: '#94A3B8', precision: 0 },
                    grid: { color: '#1E2942' },
                  },
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Recent Investigations & Recent Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="dca-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Recent Investigations</h2>
            <Link to="/cases" className="text-xs text-[#06B6D4] hover:underline">
              View all
            </Link>
          </div>
          {!data?.recent_investigations?.length ? (
            <EmptyState
              icon={FolderKanban}
              title="No Investigations Found"
              description="Start by opening a new digital forensic case."
              action={
                <Link to="/cases/new" className="dca-btn-primary text-xs">
                  Create Case
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {data.recent_investigations.map((c) => (
                <Link
                  key={c.id}
                  to={`/cases/${c.id}`}
                  className="block p-3.5 rounded-lg bg-[#101629] border border-[#1E2942] hover:border-[#8B5CF6]/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-[#06B6D4]">{c.case_number}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant={getStatusVariant(c.priority)}>{c.priority}</Badge>
                      <Badge variant={getStatusVariant(c.status)}>{c.status}</Badge>
                    </div>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-[#F8FAFC] truncate">{c.title}</p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="dca-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Recent Evidence</h2>
            <Link to="/evidence" className="text-xs text-[#06B6D4] hover:underline">
              View all
            </Link>
          </div>
          {!data?.recent_evidence?.length ? (
            <EmptyState
              icon={HardDrive}
              title="No Evidence Uploaded"
              description="Upload digital artifacts inside a case to compute SHA-256 hashes and metadata."
            />
          ) : (
            <div className="space-y-3">
              {data.recent_evidence.map((ev) => (
                <Link
                  key={ev.id}
                  to={`/evidence/${ev.id}`}
                  className="block p-3.5 rounded-lg bg-[#101629] border border-[#1E2942] hover:border-[#06B6D4]/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-[#A78BFA]">{ev.evidence_uid}</span>
                    <Badge variant={getStatusVariant(ev.analysis_status)}>{ev.analysis_status}</Badge>
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#F8FAFC] truncate">
                    {ev.original_filename}
                  </p>
                  {ev.sha256_hash && (
                    <p className="mt-1 text-[11px] font-mono text-[#64748B] truncate">
                      SHA-256: {ev.sha256_hash}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="dca-card p-6">
        <h2 className="text-sm font-semibold text-[#F8FAFC] mb-4">Recent Audit Activities</h2>
        {!data?.recent_activities?.length ? (
          <p className="text-sm text-[#94A3B8]">No activity recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E2942] text-[#94A3B8]">
                  <th className="py-2.5 pr-4">Timestamp</th>
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">Action</th>
                  <th className="py-2.5 pr-4">Resource</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2942]/60">
                {data.recent_activities.map((act) => (
                  <tr key={act.id} className="hover:bg-[#101629]/60">
                    <td className="py-2.5 pr-4 font-mono text-[#94A3B8]">
                      {new Date(act.created_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 text-[#F8FAFC]">{act.user_full_name}</td>
                    <td className="py-2.5 pr-4 font-mono text-[#06B6D4]">{act.action}</td>
                    <td className="py-2.5 pr-4 text-[#94A3B8]">
                      {act.resource_type} {act.resource_id ? `(${act.resource_id})` : ''}
                    </td>
                    <td className="py-2.5">
                      <Badge variant={getStatusVariant(act.status)}>{act.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
