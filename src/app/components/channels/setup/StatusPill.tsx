// Pastilla de estado de un paso. Siempre ícono + texto (no depende solo del color).
import { CheckCircle2, AlertTriangle, CircleDot, Lock, Clock } from 'lucide-react';
import type { StepStatus } from '../../../../api/channels';

export const STATUS_UI: Record<StepStatus, { label: string; cls: string; Icon: typeof CheckCircle2 }> = {
  ok:      { label: 'Listo',          cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', Icon: CheckCircle2 },
  warning: { label: 'Revisar',        cls: 'bg-amber-50 text-amber-800 ring-amber-200',       Icon: AlertTriangle },
  action:  { label: 'Te toca',        cls: 'bg-blue-50 text-blue-700 ring-blue-200',          Icon: CircleDot },
  blocked: { label: 'Lo ve Xokly',    cls: 'bg-gray-100 text-gray-600 ring-gray-200',         Icon: Lock },
  pending: { label: 'Después',        cls: 'bg-gray-50 text-gray-500 ring-gray-200',          Icon: Clock },
};

export function StatusPill({ status }: { status: StepStatus }) {
  const { label, cls, Icon } = STATUS_UI[status];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ring-1 whitespace-nowrap ${cls}`}>
      <Icon className="w-3.5 h-3.5" aria-hidden />
      {label}
    </span>
  );
}
