import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ScrollText, Upload, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { api } from '@/services/api';
import type { CaseItem } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';

export const LogAnalysisPage: React.FC = () => {
  const [caseId, setCaseId] = useState('');
  const [logFormat, setLogFormat] = useState('AUTO');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const queryClient = useQueryClient();

  const { data: casesData } = useQuery({
    queryKey: ['cases-dropdown'],
    queryFn: async () => (await api.get('/cases', { params: { per_page: 100 } })).data,
  });

  const { data: formatsData } = useQuery({
    queryKey: ['log-formats'],
    queryFn: async () => (await api.get('/logs/formats')).data,
  });

  const { data: logFilesData } = useQuery({
    queryKey: ['log-files'],
    queryFn: async () => (await api.get('/logs/files')).data,
  });

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseId || !file) {
      setFeedback({ type: 'err', text: 'Select a case and a log file.' });
      return;
    }
    const fd = new FormData();
    fd.append('case_id', caseId);
    fd.append('log_format', logFormat);
    fd.append('file', file);

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.post('/logs/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const lf = res.data.log_file;
      setFeedback({
        type: 'ok',
        text: `Parsed ${lf.parsed_events} events (${lf.malformed_lines} malformed skipped) using ${lf.log_format}. Created ${res.data.alerts_created} alert(s).`,
      });
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['log-files'] });
      queryClient.invalidateQueries({ queryKey: ['timeline-events'] });
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.response?.data?.message || 'Log parsing failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const cases: CaseItem[] = casesData?.items || [];
  const formats: { format: string; description: string }[] = formatsData?.formats || [];
  const logFiles = logFilesData?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Log Analysis"
        subtitle="Ingest and parse system, web server, JSON, and Windows Event logs into chronological forensic timelines."
        actions={
          <Link to="/timeline" className="dca-btn-secondary text-xs">
            <Clock className="w-4 h-4" /> View Timeline
          </Link>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleUpload} className="lg:col-span-2 dca-card p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Upload & Parse Log File</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Target Case *</label>
              <select value={caseId} onChange={(e) => setCaseId(e.target.value)} className="dca-input">
                <option value="">Select case...</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.case_number} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Log Format</label>
              <select
                value={logFormat}
                onChange={(e) => setLogFormat(e.target.value)}
                className="dca-input"
              >
                <option value="AUTO">Auto-Detect Format</option>
                {formats.map((f) => (
                  <option key={f.format} value={f.format}>
                    {f.format}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Log File *</label>
            <input
              type="file"
              accept=".log,.txt,.csv,.json,.jsonl"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="dca-input"
            />
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#34D399]'
                  : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#F87171]'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <button type="submit" disabled={submitting} className="dca-btn-primary">
            <Upload className="w-4 h-4" />
            {submitting ? 'Parsing Log...' : 'Parse & Extract Timeline'}
          </button>
        </form>

        {/* Supported Formats Documentation */}
        <div className="dca-card p-6 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <ScrollText className="w-4 h-4 text-[#06B6D4]" />
            Supported Log Formats
          </h2>
          <div className="space-y-2.5 text-xs">
            {formats.map((f) => (
              <div key={f.format} className="p-2.5 rounded-lg bg-[#101629] border border-[#1E2942]">
                <p className="font-mono font-semibold text-[#06B6D4]">{f.format}</p>
                <p className="text-[#94A3B8] mt-0.5">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Parsed Log Files Table */}
      <div className="dca-card p-6">
        <h2 className="text-sm font-semibold text-[#F8FAFC] mb-4">Parsed Log Files</h2>
        {logFiles.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">No log files parsed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E2942] text-[#94A3B8]">
                  <th className="py-2.5 pr-4">Filename</th>
                  <th className="py-2.5 pr-4">Format</th>
                  <th className="py-2.5 pr-4">Total Lines</th>
                  <th className="py-2.5 pr-4">Parsed Events</th>
                  <th className="py-2.5 pr-4">Malformed Skipped</th>
                  <th className="py-2.5">Ingested At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2942]/60">
                {logFiles.map((lf: any) => (
                  <tr key={lf.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#F8FAFC]">{lf.filename}</td>
                    <td className="py-2.5 pr-4">
                      <Badge variant="cyan">{lf.log_format}</Badge>
                    </td>
                    <td className="py-2.5 pr-4 text-[#94A3B8]">{lf.total_lines}</td>
                    <td className="py-2.5 pr-4 text-[#34D399] font-semibold">{lf.parsed_events}</td>
                    <td className="py-2.5 pr-4 text-[#FBBF24]">{lf.malformed_lines}</td>
                    <td className="py-2.5 font-mono text-[#64748B]">
                      {new Date(lf.created_at).toLocaleString()}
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
