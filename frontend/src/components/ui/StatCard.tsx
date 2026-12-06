import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  accent?: 'purple' | 'cyan' | 'success' | 'warning' | 'danger';
  subtitle?: string;
}

const ACCENT_MAP = {
  purple: 'bg-[#8B5CF6]/15 text-[#8B5CF6] border-[#8B5CF6]/30',
  cyan: 'bg-[#06B6D4]/15 text-[#06B6D4] border-[#06B6D4]/30',
  success: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30',
  warning: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30',
  danger: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon: Icon,
  accent = 'purple',
  subtitle,
}) => (
  <div className="dca-card-hover p-5 flex items-start justify-between">
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">{label}</p>
      <p className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">{value}</p>
      {subtitle && <p className="mt-1 text-xs text-[#64748B]">{subtitle}</p>}
    </div>
    <div className={`p-2.5 rounded-lg border ${ACCENT_MAP[accent]}`}>
      <Icon className="w-5 h-5" />
    </div>
  </div>
);
