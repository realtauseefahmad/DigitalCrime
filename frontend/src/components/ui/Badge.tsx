import React from 'react';

type BadgeVariant = 'purple' | 'cyan' | 'success' | 'warning' | 'danger' | 'neutral';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  purple: 'bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/30',
  cyan: 'bg-[#06B6D4]/15 text-[#22D3EE] border-[#06B6D4]/30',
  success: 'bg-[#10B981]/15 text-[#34D399] border-[#10B981]/30',
  warning: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30',
  danger: 'bg-[#EF4444]/15 text-[#F87171] border-[#EF4444]/30',
  neutral: 'bg-[#94A3B8]/15 text-[#CBD5E1] border-[#94A3B8]/30',
};

export function getStatusVariant(status: string): BadgeVariant {
  switch (status?.toUpperCase()) {
    case 'CRITICAL':
    case 'FAILED':
    case 'DENIED':
    case 'FAILURE':
    case 'ESCALATED':
      return 'danger';
    case 'HIGH':
    case 'UNDER_REVIEW':
    case 'PROCESSING':
    case 'QUEUED':
    case 'UNREVIEWED':
      return 'warning';
    case 'COMPLETED':
    case 'CLOSED':
    case 'REVIEWED':
    case 'SUCCESS':
    case 'ACTIVE':
      return 'success';
    case 'IN_PROGRESS':
    case 'OPEN':
      return 'cyan';
    case 'MEDIUM':
      return 'purple';
    default:
      return 'neutral';
  }
}

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}> = ({ children, variant = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${VARIANT_CLASSES[variant]} ${className}`}
  >
    {children}
  </span>
);
