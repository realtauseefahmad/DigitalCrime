import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  Download,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '@/services/api';
import type { EvidenceItem, EvidenceHashRecord, AnalysisResultItem } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, getStatusVariant } from '@/components/ui/Badge';

export const EvidenceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [verifyResult, setVerifyResult] = useState<{
    integrity_verified: boolean;
    recalculated_sha256: string;
  } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['evidence-detail', id],
    queryFn: async () => (await api.get(`/evidence/${id}`)).data,
  });

  const verifyMutation = useMutation({
    mutationFn: async () => (await api.post(`/evidence/${id}/verify`)).data.verification,
    onSuccess: (res) => {
      setVerifyResult(res);
      queryClient.invalidateQueries({ queryKey: ['evidence-detail', id] });
    },
  });

  const reanalyzeMutation = useMutation({
    mutationFn: async () => api.post(`/evidence/${id}/reanalyze`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['evidence-detail', id] }),
  });

  const handleDownload = async () => {
    const res = await api.get(`/evidence/${id}/download`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', ev.original_filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  if (isLoading || !data?.evidence) {
    return <div className="dca-card p-8 text-sm text-[#94A3B8]">Loading evidence details...</div>;
  }

  const ev: EvidenceItem = data.evidence;
  const hashes: EvidenceHashRecord[] = data.hashes || [];
  const results: AnalysisResultItem[] = data.results || [];

  return (
    <div className="space-y-6">
      <Link to="/evidence" className="inline-flex items-center gap-2 text-xs text-[#94A3B8] hover:text-white">
        <ArrowLeft className="w-4 h-4" /> Back to Evidence
      </Link>

      <PageHeader
        title={`${ev.evidence_uid} — ${ev.original_filename}`}
        subtitle={`Uploaded by ${ev.uploaded_by || 'Investigator'} · ${ev.file_size.toLocaleString()} bytes`}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => verifyMutation.mutate()}
              disabled={verifyMutation.isPending}
              className="dca-btn-primary text-xs"
            >
              <ShieldCheck className="w-4 h-4" />
              {verifyMutation.isPending ? 'Verifying...' : 'Verify SHA-256 Integrity'}
            </button>
            <button
              type="button"
              onClick={() => reanalyzeMutation.mutate()}
              disabled={reanalyzeMutation.isPending}
              className="dca-btn-secondary text-xs"
            >
              <RefreshCw className="w-4 h-4" /> Re-analyze
            </button>
            <button type="button" onClick={handleDownload} className="dca-btn-secondary text-xs">
              <Download className="w-4 h-4" /> Download Original
            </button>
          </div>
        }
      />

      {verifyResult && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center gap-3 ${
            verifyResult.integrity_verified
              ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#34D399]'
              : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#F87171]'
          }`}
        >
          {verifyResult.integrity_verified ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <div>
            <p className="font-semibold">
              {verifyResult.integrity_verified
                ? 'Integrity Verified: Recalculated SHA-256 matches baseline ingest hash.'
                : 'Integrity Mismatch Detected! Stored artifact hash differs from baseline.'}
            </p>
            <p className="font-mono mt-1">SHA-256: {verifyResult.recalculated_sha256}</p>
          </div>
        </div>
      )}

      {/* Metadata Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="dca-card p-6 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Forensic File Metadata</h2>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-[#64748B]">Original Filename</dt>
              <dd className="text-[#F8FAFC] font-medium mt-0.5">{ev.original_filename}</dd>
            </div>
            <div>
              <dt className="text-[#64748B]">File Extension</dt>
              <dd className="text-[#F8FAFC] font-mono mt-0.5">.{ev.file_extension || 'none'}</dd>
            </div>
            <div>
              <dt className="text-[#64748B]">MIME Type</dt>
              <dd className="text-[#06B6D4] font-mono mt-0.5">{ev.mime_type || 'N/A'}</dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Detected File Type</dt>
              <dd className="text-[#F8FAFC] mt-0.5">{ev.detected_file_type || 'N/A'}</dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Extension Mismatch</dt>
              <dd className="mt-0.5">
                <Badge variant={ev.extension_mismatch ? 'danger' : 'success'}>
                  {ev.extension_mismatch ? 'MISMATCH DETECTED' : 'MATCHES'}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-[#64748B]">Duplicate Status</dt>
              <dd className="mt-0.5">
                <Badge variant={ev.is_duplicate ? 'warning' : 'success'}>
                  {ev.is_duplicate ? `DUPLICATE (#${ev.duplicate_of_id})` : 'UNIQUE'}
                </Badge>
              </dd>
            </div>
          </dl>
          <div className="pt-3 border-t border-[#1E2942]">
            <p className="text-xs text-[#64748B]">Baseline SHA-256</p>
            <p className="text-xs font-mono text-[#06B6D4] break-all mt-1">
              {ev.sha256_hash || 'Pending'}
            </p>
          </div>
        </div>

        {/* Hash Verification History */}
        <div className="dca-card p-6 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Chain-of-Custody Hash Log</h2>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {hashes.map((h) => (
              <div
                key={h.id}
                className="p-3 rounded-lg bg-[#101629] border border-[#1E2942] text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F8FAFC]">{h.verification_type}</span>
                  <Badge variant={h.verified ? 'success' : 'danger'}>
                    {h.verified ? 'VERIFIED' : 'MISMATCH'}
                  </Badge>
                </div>
                <p className="font-mono text-[11px] text-[#06B6D4] break-all">{h.hash_value}</p>
                <p className="text-[11px] text-[#64748B]">
                  By {h.verified_by} · {new Date(h.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Analysis Results */}
      <div className="dca-card p-6 space-y-3">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">Analysis Results</h2>
        {results.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">No analysis results yet.</p>
        ) : (
          <div className="space-y-3">
            {results.map((r) => (
              <div key={r.id} className="p-4 rounded-lg bg-[#101629] border border-[#1E2942]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-[#A78BFA]">{r.analyzer_name}</span>
                  <Badge variant={getStatusVariant(ev.analysis_status)}>{r.findings_count} findings</Badge>
                </div>
                <p className="text-xs text-[#F8FAFC]">{r.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
