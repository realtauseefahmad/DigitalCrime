export interface User {
  id: number;
  email: string;
  username: string;
  full_name: string;
  role: string;
  permissions: string[];
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface CaseMember {
  id: number;
  case_id: number;
  user_id: number;
  access_level: 'LEAD' | 'INVESTIGATOR' | 'REVIEWER';
  user: {
    id: number;
    full_name: string;
    username: string;
    email: string;
  } | null;
}

export interface CaseItem {
  id: number;
  case_number: string;
  title: string;
  description: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'UNDER_REVIEW' | 'CLOSED' | 'ARCHIVED';
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  lead_investigator_id: number;
  lead_investigator: {
    id: number;
    full_name: string;
    username: string;
  } | null;
  collaboration_enabled: boolean;
  is_archived: boolean;
  members: CaseMember[];
  evidence_count?: number;
  alert_count?: number;
  created_at: string;
  updated_at: string;
}

export interface EvidenceItem {
  id: number;
  evidence_uid: string;
  case_id: number;
  uploaded_by_id: number;
  uploaded_by: string | null;
  original_filename: string;
  file_size: number;
  file_extension: string | null;
  mime_type: string | null;
  detected_file_type: string | null;
  sha256_hash: string | null;
  is_duplicate: boolean;
  duplicate_of_id: number | null;
  extension_mismatch: boolean;
  analysis_status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  file_created_at: string | null;
  file_modified_at: string | null;
  custody_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface EvidenceHashRecord {
  id: number;
  evidence_id: number;
  algorithm: string;
  hash_value: string;
  verified: boolean;
  verification_type: string;
  verified_by: string;
  created_at: string;
}

export interface AnalysisResultItem {
  id: number;
  evidence_id: number;
  job_id: number | null;
  analyzer_name: string;
  summary: string | null;
  metadata: Record<string, unknown>;
  findings_count: number;
  created_at: string;
}

export interface TimelineEventItem {
  id: number;
  case_id: number;
  log_file_id: number | null;
  evidence_id: number | null;
  event_timestamp: string;
  event_type: string;
  source: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
  description: string;
  raw_line: string | null;
}

export interface AlertItem {
  id: number;
  alert_uid: string;
  case_id: number;
  evidence_id: number | null;
  evidence_filename: string | null;
  rule_id: number | null;
  detection_rule: string;
  explanation: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
  review_status: 'UNREVIEWED' | 'REVIEWED' | 'FALSE_POSITIVE' | 'ESCALATED';
  investigation_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface IOCRuleItem {
  id: number;
  name: string;
  rule_type: 'IP_INDICATOR' | 'FILE_HASH' | 'EXTENSION_MISMATCH' | 'FILENAME_PATTERN' | 'LOG_PATTERN';
  pattern: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
  description: string;
  is_active: boolean;
  created_at: string;
}

export interface ReportItem {
  id: number;
  report_uid: string;
  case_id: number;
  case_number: string | null;
  generated_by: string | null;
  title: string;
  report_format: 'PDF' | 'CSV' | 'JSON';
  file_size: number;
  summary_snapshot: Record<string, number> | null;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  user_id: number | null;
  username: string;
  user_full_name: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  ip_address: string | null;
  details: Record<string, unknown> | null;
  status: string;
  created_at: string;
}

export interface DashboardStats {
  stats: {
    total_cases: number;
    active_investigations: number;
    closed_cases: number;
    total_evidence: number;
    completed_analyses: number;
    pending_analyses: number;
    failed_analyses: number;
    suspicious_indicators: number;
    unreviewed_alerts: number;
  };
  charts: {
    case_status_distribution: Record<string, number>;
    evidence_processing: Record<string, number>;
    alerts_by_severity: Record<string, number>;
  };
  recent_investigations: CaseItem[];
  recent_evidence: EvidenceItem[];
  recent_activities: AuditLogItem[];
}
