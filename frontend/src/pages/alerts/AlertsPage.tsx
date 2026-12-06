import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Search, ShieldAlert, Plus } from 'lucide-react';
import { api } from '@/services/api';
import type { AlertItem, IOCRuleItem } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, getStatusVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

export const AlertsPage: React.FC = () => {
  const [tab, setTab] = useState<'alerts' | 'rules'>('alerts');
  const [severity, setSeverity] = useState('');
  const [reviewStatus, setReviewStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null);
  const [notes, setNotes] = useState('');
  const [nextStatus, setNextStatus] = useState('REVIEWED');

  // New IOC Rule form
  const [ruleName, setRuleName] = useState('');
  const [ruleType, setRuleType] = useState('IP_INDICATOR');
  const [rulePattern, setRulePattern] = useState('');
  const [ruleSeverity, setRuleSeverity] = useState('HIGH');
  const [ruleDesc, setRuleDesc] = useState('');

  const queryClient = useQueryClient();

  const { data: alertsData, isLoading } = useQuery({
    queryKey: ['alerts', severity, reviewStatus, search],
    queryFn: async () =>
      (
        await api.get('/alerts', {
          params: {
            severity: severity || undefined,
            review_status: reviewStatus || undefined,
            search: search || undefined,
          },
        })
      ).data,
  });

  const { data: rulesData } = useQuery({
    queryKey: ['ioc-rules'],
    queryFn: async () => (await api.get('/ioc-rules')).data,
  });

  const reviewMutation = useMutation({
    mutationFn: async () =>
      api.patch(`/alerts/${selectedAlert!.id}/review`, {
        review_status: nextStatus,
        investigation_notes: notes,
      }),
    onSuccess: () => {
      setSelectedAlert(null);
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });

  const createRuleMutation = useMutation({
    mutationFn: async () =>
      api.post('/ioc-rules', {
        name: ruleName,
        rule_type: ruleType,
        pattern: rulePattern,
        severity: ruleSeverity,
        description: ruleDesc,
      }),
    onSuccess: () => {
      setRuleName('');
      setRulePattern('');
      setRuleDesc('');
      queryClient.invalidateQueries({ queryKey: ['ioc-rules'] });
    },
  });

  const toggleRuleMutation = useMutation({
    mutationFn: async (ruleId: number) => api.patch(`/ioc-rules/${ruleId}/toggle`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ioc-rules'] }),
  });

  const alerts: AlertItem[] = alertsData?.items || [];
  const rules: IOCRuleItem[] = rulesData?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suspicious Indicator Detection"
        subtitle="Explainable rule-based investigative leads. Alerts require analyst verification and are not proof of malicious conduct."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('alerts')}
              className={tab === 'alerts' ? 'dca-btn-primary text-xs' : 'dca-btn-secondary text-xs'}
            >
              Alerts ({alerts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('rules')}
              className={tab === 'rules' ? 'dca-btn-primary text-xs' : 'dca-btn-secondary text-xs'}
            >
              IOC Rules ({rules.length})
            </button>
          </div>
        }
      />

      {tab === 'alerts' ? (
        <>
          <div className="dca-card p-4 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search alert UID, rule, explanation..."
                className="dca-input pl-9"
              />
            </div>
            <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="dca-input w-auto">
              <option value="">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
            <select
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value)}
              className="dca-input w-auto"
            >
              <option value="">All Review Statuses</option>
              <option value="UNREVIEWED">Unreviewed</option>
              <option value="REVIEWED">Reviewed</option>
              <option value="ESCALATED">Escalated</option>
              <option value="FALSE_POSITIVE">False Positive</option>
            </select>
          </div>

          {isLoading ? (
            <div className="dca-card p-8 text-center text-sm text-[#94A3B8]">Loading alerts...</div>
          ) : alerts.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="No Suspicious Alerts"
              description="No indicator rules have triggered on your ingested evidence or logs."
            />
          ) : (
            <div className="space-y-3">
              {alerts.map((al) => (
                <div key={al.id} className="dca-card p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs text-[#06B6D4]">{al.alert_uid}</span>
                      <Badge variant={getStatusVariant(al.severity)}>{al.severity}</Badge>
                      <Badge variant={getStatusVariant(al.review_status)}>{al.review_status}</Badge>
                      <span className="text-sm font-semibold text-[#F8FAFC]">{al.detection_rule}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAlert(al);
                        setNotes(al.investigation_notes || '');
                        setNextStatus(al.review_status === 'UNREVIEWED' ? 'REVIEWED' : al.review_status);
                      }}
                      className="dca-btn-secondary py-1.5 px-3 text-xs"
                    >
                      Review / Annotate
                    </button>
                  </div>
                  <p className="text-xs text-[#CBD5E1]">{al.explanation}</p>
                  {al.investigation_notes && (
                    <p className="text-xs text-[#A78BFA] bg-[#8B5CF6]/10 p-2 rounded border border-[#8B5CF6]/20">
                      Investigator Notes: {al.investigation_notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {selectedAlert && (
            <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
              <div className="dca-card max-w-lg w-full p-6 space-y-4">
                <h3 className="text-base font-semibold text-[#F8FAFC]">
                  Review Alert {selectedAlert.alert_uid}
                </h3>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Review Status</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="dca-input"
                  >
                    <option value="REVIEWED">REVIEWED</option>
                    <option value="ESCALATED">ESCALATED</option>
                    <option value="FALSE_POSITIVE">FALSE_POSITIVE</option>
                    <option value="UNREVIEWED">UNREVIEWED</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">Investigation Notes</label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="dca-input"
                    placeholder="Document triage findings..."
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedAlert(null)}
                    className="dca-btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewMutation.mutate()}
                    disabled={reviewMutation.isPending}
                    className="dca-btn-primary text-xs"
                  >
                    Save Review
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="dca-card p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#8B5CF6]" /> Add IOC Rule
            </h2>
            <input
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Rule Name"
              className="dca-input"
            />
            <select value={ruleType} onChange={(e) => setRuleType(e.target.value)} className="dca-input">
              <option value="IP_INDICATOR">IP Indicator</option>
              <option value="FILE_HASH">File SHA-256 Hash</option>
              <option value="FILENAME_PATTERN">Filename Regex</option>
              <option value="LOG_PATTERN">Log Regex</option>
            </select>
            <input
              value={rulePattern}
              onChange={(e) => setRulePattern(e.target.value)}
              placeholder="Pattern, IP, or SHA-256"
              className="dca-input font-mono"
            />
            <select
              value={ruleSeverity}
              onChange={(e) => setRuleSeverity(e.target.value)}
              className="dca-input"
            >
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
            <textarea
              rows={2}
              value={ruleDesc}
              onChange={(e) => setRuleDesc(e.target.value)}
              placeholder="Rule explanation..."
              className="dca-input"
            />
            <button
              type="button"
              onClick={() => createRuleMutation.mutate()}
              disabled={!ruleName || !rulePattern || !ruleDesc || createRuleMutation.isPending}
              className="dca-btn-primary w-full text-xs"
            >
              Create IOC Rule
            </button>
          </div>

          <div className="lg:col-span-2 dca-card p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#06B6D4]" /> Configured Detection Rules
            </h2>
            {rules.map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-lg bg-[#101629] border border-[#1E2942] flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-[#F8FAFC]">{r.name}</span>
                    <Badge variant="cyan">{r.rule_type}</Badge>
                    <Badge variant={getStatusVariant(r.severity)}>{r.severity}</Badge>
                  </div>
                  <p className="text-xs font-mono text-[#A78BFA] mt-1 break-all">{r.pattern}</p>
                  <p className="text-xs text-[#94A3B8] mt-1">{r.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleRuleMutation.mutate(r.id)}
                  className={`px-3 py-1 rounded text-xs font-medium border shrink-0 ${
                    r.is_active
                      ? 'bg-[#10B981]/15 text-[#34D399] border-[#10B981]/30'
                      : 'bg-[#64748B]/15 text-[#94A3B8] border-[#64748B]/30'
                  }`}
                >
                  {r.is_active ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
