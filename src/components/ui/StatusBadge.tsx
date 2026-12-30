import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import type { RequirementStatus } from '../../types/brief.ts';

interface StatusBadgeProps {
  status: RequirementStatus;
  compact?: boolean;
}

const CONFIG: Record<
  RequirementStatus,
  {
    label: string;
    classes: string;
    Icon: typeof CheckCircle2;
  }
> = {
  CONFIRMED: {
    label: 'Confirmed',
    classes: 'bg-[#e5f7ee] text-[#216449] border-[#c8e9d8]',
    Icon: CheckCircle2,
  },
  UNCLEAR: {
    label: 'Needs clarity',
    classes: 'bg-[#fff6e2] text-[#8b5c13] border-[#f0dfb8]',
    Icon: AlertTriangle,
  },
  MISSING: {
    label: 'Not mentioned',
    classes: 'bg-[#fff0eb] text-[#99473e] border-[#f0d2cb]',
    Icon: HelpCircle,
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const { label, classes, Icon } = CONFIG[status];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-bold tracking-wide ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      } ${classes}`}
    >
      <Icon className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} aria-hidden="true" />
      {label}
    </span>
  );
}
