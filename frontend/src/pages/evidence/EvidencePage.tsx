import React, { useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, HardDrive, Search, AlertTriangle, CheckCircle2, Copy } from 'lucide-react';
import { api } from '@/services/api';
import type { CaseItem, EvidenceItem } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge, getStatusVariant } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

export const EvidencePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [selectedCaseId, setSelectedCaseId] = useState(searchParams.get('case_id') || '');
  const [custodyNotes, setCustodyNotes] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadMessage, setUploadMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();

  const { data: casesData } = useQuery({
    queryKey: ['cases-dropdown'],
    queryFn: async () => (await api.get('/cases', { params: { per_page: 100 } })).data,
  });

  const { data: evidenceData, isLoading } = useQuery({
    queryKey: ['evidence', selectedCaseId, statusFilter, search],
    queryFn: async () =>
      (
        await api.get('/evidence', {
          params: {
            case_id: selectedCaseId || undefined,
            status: statusFilter || undefined,
            search: search || undefined,
          },
        })
      ).data,
  });

  const handleFilesUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!selectedCaseId) {
      setUploadMessage({ type: 'err', text: 'Select a target investigation case before uploading.' });
      return;
    }

    const formData = new FormData();
    formData.append('case_id', selectedCaseId);
    if (custodyNotes.trim()) formData.append('custody_notes', custodyNotes.trim());
    Array.from(files).forEach((f) => formData.append('files', f));

    setUploadMessage(null);
    setUploadProgress(0);
    try {
      const res = await api.post('/evidence/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        },
      });
      setUploadMessage({
        type: 'ok',
        text: `Uploaded and analyzed ${res.data.items.length} evidence file(s).`,
      });
      setCustodyNotes('');
      queryClient.invalidateQueries({ queryKey: ['evidence'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    } catch (err: any) {
      setUploadMessage({
        type: 'err',
        text: err.response?.data?.message || 'Evidence upload failed.',
      });
    } finally {
      setUploadProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const cases: CaseItem[] = casesData?.items || [];
  const items: EvidenceItem[] = evidenceData?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evidence Management & Ingestion"
        subtitle="Securely ingest digital artifacts with automatic SHA-256 hashing, magic-byte inspection, and duplicate detection."
      />

      {/* Upload Zone */}
      <div className="dca-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Target Investigation Case *
            </label>
            <select
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="dca-input"
            >
              <option value="">Select a case...</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.case_number} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Chain-of-Custody Notes (Optional)
            </label>
            <input
              value={custodyNotes}
              onChange={(e) => setCustodyNotes(e.target.value)}
              className="dca-input"
              placeholder="e.g., Acquired from workstation WS-04 /var/log"
            />
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFilesUpload(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
            dragActive
              ? 'border-[#8B5CF6] bg-[#8B5CF6]/10'
              : 'border-[#1E2942] bg-[#101629]/60 hover:border-[#8B5CF6]/50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => handleFilesUpload(e.target.files)}
          />
          <Upload className="w-8 h-8 text-[#8B5CF6] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#F8FAFC]">
            Drag and drop single or multiple evidence files here, or click to browse
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Files are stored in isolated non-executable storage with SHA-256 chain-of-custody.
          </p>
        </div>

        {uploadProgress !== null && (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-[#94A3B8]">
              <span>Uploading & analyzing evidence...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 bg-[#101629] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {uploadMessage && (
          <div
            className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
              uploadMessage.type === 'ok'
                ? 'bg-[#10B981]/10 border-[#10B981]/30 text-[#34D399]'
                : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#F87171]'
            }`}
          >
            {uploadMessage.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            <span>{uploadMessage.text}</span>
          </div>
        )}
      </div>

      {/* Filter & Evidence List */}
      <div className="dca-card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search filename, UID, or SHA-256 hash..."
            className="dca-input pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="dca-input w-auto min-w-[160px]"
        >
          <option value="">All Analysis Statuses</option>
          <option value="COMPLETED">Completed</option>
          <option value="PROCESSING">Processing</option>
          <option value="QUEUED">Queued</option>
          <option value="FAILED">Failed</option>
        </select>
      </div>

      {isLoading ? (
        <div className="dca-card p-8 text-center text-sm text-[#94A3B8]">Loading evidence...</div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={HardDrive}
          title="No Evidence Found"
          description="Select a case above and upload digital evidence files to begin forensic hashing and metadata extraction."
        />
      ) : (
        <div className="dca-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#1E2942] bg-[#101629] text-xs uppercase tracking-wider text-[#94A3B8]">
                  <th className="py-3 px-4">Evidence UID</th>
                  <th className="py-3 px-4">Filename</th>
                  <th className="py-3 px-4">Detected Type</th>
                  <th className="py-3 px-4">SHA-256 Hash</th>
                  <th className="py-3 px-4">Flags</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2942]">
                {items.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[#101629]/70">
                    <td className="py-3 px-4 font-mono text-xs text-[#A78BFA]">
                      <Link to={`/evidence/${ev.id}`} className="hover:underline">
                        {ev.evidence_uid}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#F8FAFC]">
                      <Link to={`/evidence/${ev.id}`} className="hover:text-[#06B6D4]">
                        {ev.original_filename}
                      </Link>
                      <p className="text-[11px] text-[#64748B]">{ev.file_size.toLocaleString()} bytes</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#94A3B8]">
                      {ev.detected_file_type || 'Pending'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#06B6D4]">
                      {ev.sha256_hash ? (
                        <span className="inline-flex items-center gap-1.5" title={ev.sha256_hash}>
                          {ev.sha256_hash.slice(0, 16)}...
                          <Copy
                            className="w-3 h-3 cursor-pointer text-[#64748B] hover:text-white"
                            onClick={() => navigator.clipboard.writeText(ev.sha256_hash || '')}
                          />
                        </span>
                      ) : (
                        'Pending'
                      )}
                    </td>
                    <td className="py-3 px-4 space-x-1">
                      {ev.extension_mismatch && <Badge variant="danger">Mismatch</Badge>}
                      {ev.is_duplicate && <Badge variant="warning">Duplicate</Badge>}
                      {!ev.extension_mismatch && !ev.is_duplicate && (
                        <span className="text-xs text-[#64748B]">Clean</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={getStatusVariant(ev.analysis_status)}>{ev.analysis_status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
