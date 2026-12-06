import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileSearch, AlertTriangle, Copy, CheckCircle2 } from 'lucide-react';
import { api } from '@/services/api';
import type { EvidenceItem } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, getStatusVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

export const EvidenceAnalysisPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['evidence-analysis-overview'],
    queryFn: async () => (await api.get('/evidence', { params: { per_page: 50 } })).data,
  });

  const items: EvidenceItem[] = data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evidence Analysis Pipeline"
        subtitle="Inspect SHA-256 cryptographic hashes, magic-byte file type mismatches, and duplicate artifacts."
        actions={
          <Link to="/evidence" className="dca-btn-primary text-xs">
            Upload New Evidence
          </Link>
        }
      />

      {isLoading ? (
        <div className="dca-card p-8 text-center text-sm text-[#94A3B8]">Loading analysis pipeline...</div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No Analyzed Evidence Yet"
          description="Upload evidence files to automatically run SHA-256 hashing, metadata extraction, and mismatch detection."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((ev) => (
            <Link
              key={ev.id}
              to={`/evidence/${ev.id}`}
              className="dca-card-hover p-5 flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[#06B6D4]">{ev.evidence_uid}</span>
                  <Badge variant={getStatusVariant(ev.analysis_status)}>{ev.analysis_status}</Badge>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-[#F8FAFC] truncate">
                  {ev.original_filename}
                </h3>
                <p className="text-xs text-[#94A3B8] mt-1">{ev.detected_file_type || 'Unknown type'}</p>
              </div>

              <div className="pt-3 border-t border-[#1E2942] space-y-2 text-xs">
                <p className="font-mono text-[11px] text-[#64748B] truncate">
                  SHA-256: {ev.sha256_hash || 'Pending'}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  {ev.extension_mismatch ? (
                    <span className="inline-flex items-center gap-1 text-[#F87171]">
                      <AlertTriangle className="w-3.5 h-3.5" /> Extension Mismatch
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#34D399]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Type Verified
                    </span>
                  )}
                  {ev.is_duplicate && (
                    <span className="inline-flex items-center gap-1 text-[#FBBF24]">
                      <Copy className="w-3.5 h-3.5" /> Duplicate Hash
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
