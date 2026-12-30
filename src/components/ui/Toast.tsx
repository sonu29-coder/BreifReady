import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { ToastMessage } from '../../state/useBriefStore.ts';

interface ToastProps {
  toast: ToastMessage | null;
}

export function Toast({ toast }: ToastProps) {
  if (!toast) return null;

  const toneStyles: Record<ToastMessage['tone'], string> = {
    success: 'bg-gradient-to-r from-[#173b52] to-[#315286] text-white border-[#59b7b0]/60',
    info: 'bg-gradient-to-r from-[#173b52] to-[#315286] text-white border-[#8de0d2]/50',
    warning: 'bg-gradient-to-r from-[#704e18] to-[#916219] text-white border-[#f1deb6]/60',
  };

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'warning'
        ? AlertTriangle
        : Info;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className={`animate-toast-in fixed bottom-5 right-5 z-50 flex max-w-[min(460px,calc(100vw-28px))] items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl ${toneStyles[toast.tone]}`}
    >
      <Icon className="h-4 w-4 shrink-0 text-[#96e0d5]" aria-hidden="true" />
      <span>{toast.text}</span>
    </div>
  );
}
