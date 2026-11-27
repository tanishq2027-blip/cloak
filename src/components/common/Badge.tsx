import React from 'react';
import { PIICategory, ConfidenceScore } from '@/types/pii';

export interface CategoryBadgeProps {
  category: PIICategory;
  showIcon?: boolean;
  className?: string;
  size?: 'sm' | 'md';
}

export const CATEGORY_CONFIG: Record<
  PIICategory,
  { label: string; text: string; bg: string; border: string; dot: string }
> = {
  email: {
    label: 'Email',
    text: 'text-blue-700',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    dot: 'bg-blue-500',
  },
  phone: {
    label: 'Phone',
    text: 'text-purple-700',
    bg: 'bg-purple-50',
    border: 'border-purple-200',
    dot: 'bg-purple-500',
  },
  aadhaar: {
    label: 'Aadhaar',
    text: 'text-amber-800',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    dot: 'bg-amber-600',
  },
  pan: {
    label: 'PAN Card',
    text: 'text-[#B4690E]',
    bg: 'bg-[#FDF6E9]',
    border: 'border-[#B4690E]/25',
    dot: 'bg-[#B4690E]',
  },
  credit_card: {
    label: 'Payment Card',
    text: 'text-[#B9382C]',
    bg: 'bg-[#FCEEEC]',
    border: 'border-[#B9382C]/25',
    dot: 'bg-[#B9382C]',
  },
  ipv4: {
    label: 'IPv4',
    text: 'text-[#3D7A5A]',
    bg: 'bg-[#EDF5F0]',
    border: 'border-[#3D7A5A]/20',
    dot: 'bg-[#3D7A5A]',
  },
  ipv6: {
    label: 'IPv6',
    text: 'text-[#3D7A5A]',
    bg: 'bg-[#EDF5F0]',
    border: 'border-[#3D7A5A]/20',
    dot: 'bg-[#3D7A5A]',
  },
  person: {
    label: 'Person',
    text: 'text-[#B9382C]',
    bg: 'bg-[#FCEEEC]',
    border: 'border-[#B9382C]/25',
    dot: 'bg-[#B9382C]',
  },
  address: {
    label: 'Address',
    text: 'text-[#C85A32]',
    bg: 'bg-[#FDF0EB]',
    border: 'border-[#C85A32]/25',
    dot: 'bg-[#C85A32]',
  },
  organization: {
    label: 'Organization',
    text: 'text-slate-700',
    bg: 'bg-slate-100',
    border: 'border-slate-300',
    dot: 'bg-slate-600',
  },
  dob: {
    label: 'Date of Birth',
    text: 'text-[#B4690E]',
    bg: 'bg-[#FDF6E9]',
    border: 'border-[#B4690E]/25',
    dot: 'bg-[#B4690E]',
  },
  medical_info: {
    label: 'Medical Info',
    text: 'text-rose-800',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    dot: 'bg-rose-600',
  },
  employee_id: {
    label: 'Employee ID',
    text: 'text-stone-700',
    bg: 'bg-[#F3F1EC]',
    border: 'border-[#D1CCC2]',
    dot: 'bg-stone-600',
  },
  passport: {
    label: 'Passport',
    text: 'text-[#B9382C]',
    bg: 'bg-[#FCEEEC]',
    border: 'border-[#B9382C]/25',
    dot: 'bg-[#B9382C]',
  },
  family_info: {
    label: 'Family Info',
    text: 'text-[#C85A32]',
    bg: 'bg-[#FDF0EB]',
    border: 'border-[#C85A32]/25',
    dot: 'bg-[#C85A32]',
  },
  education: {
    label: 'Education',
    text: 'text-teal-800',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    dot: 'bg-teal-600',
  },
  custom: {
    label: 'Custom Rule',
    text: 'text-teal-700',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    dot: 'bg-teal-500',
  },
};

export const CategoryBadge: React.FC<CategoryBadgeProps> = ({
  category,
  className = '',
  size = 'md',
}) => {
  const config = CATEGORY_CONFIG[category] || CATEGORY_CONFIG.custom;
  const sizeClasses = size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono font-medium rounded-full border ${config.bg} ${config.text} ${config.border} ${sizeClasses} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
};

export interface ConfidenceBadgeProps {
  confidence: ConfidenceScore;
  className?: string;
}

export const ConfidenceBadge: React.FC<ConfidenceBadgeProps> = ({
  confidence,
  className = '',
}) => {
  const styles = {
    high: 'text-[#3D7A5A] bg-[#EDF5F0] border-[#3D7A5A]/20',
    medium: 'text-[#B4690E] bg-[#FDF6E9] border-[#B4690E]/20',
    low: 'text-[#57534E] bg-[#F3F1EC] border-[#E5E2DC]',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[10px] uppercase font-mono font-medium rounded-full border ${styles[confidence]} ${className}`}
    >
      {confidence}
    </span>
  );
};
