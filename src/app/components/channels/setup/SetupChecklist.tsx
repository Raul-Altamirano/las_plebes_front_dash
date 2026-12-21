// Lista de pasos con barra de avance. Cada paso es una tarjeta que se abre;
// por defecto se abre el primer paso que necesita algo.
import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { StepStatus } from '../../../../api/channels';
import { StatusPill } from './StatusPill';

export type ChecklistStep = {
  key: string;
  title: string;
  /** Una línea que se ve aunque la tarjeta esté cerrada */
  summary: ReactNode;
  status: StepStatus;
  icon?: ReactNode;
  /** Contenido al abrir: explicación, instrucciones y botones */
  body?: ReactNode;
  highlighted?: boolean;
};

const NEEDS_ATTENTION: StepStatus[] = ['action', 'warning'];

export function SetupChecklist({
  title,
  subtitle,
  steps,
  accent,
  right,
}: {
  title: string;
  subtitle?: ReactNode;
  steps: ChecklistStep[];
  accent: string;
  right?: ReactNode;
}) {
  const done = steps.filter((s) => s.status === 'ok' || s.status === 'warning').length;
  const pct = Math.round((done / Math.max(steps.length, 1)) * 100);

  const firstOpen = steps.find((s) => NEEDS_ATTENTION.includes(s.status))?.key ?? null;
  const [open, setOpen] = useState<string | null>(firstOpen);
  // Si cambia el estado (p. ej. tras "revisar"), abre el siguiente pendiente
  useEffect(() => setOpen(firstOpen), [firstOpen]);

  // Un aviso cuenta como listo (funciona), pero se dice aparte para que no pase desapercibido
  const toReview = steps.filter((st) => st.status === 'warning').length;

  return (
    <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <header className="px-4 py-3 border-b border-gray-100">
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-gray-900">{title}</h3>
            {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
          </div>
          {right}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div
            className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden"
            role="progressbar"
            aria-valuenow={done}
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-label="Avance de la conexión"
          >
            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: accent }} />
          </div>
          <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
            {done} de {steps.length} listos
            {toReview > 0 && <span className="text-amber-700"> · {toReview} por revisar</span>}
          </span>
        </div>
      </header>

      <ul className="divide-y divide-gray-100">
        {steps.map((s, i) => {
          const expanded = open === s.key;
          return (
            <li key={s.key} className={s.highlighted ? 'bg-gray-50/60' : ''}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : s.key)}
                aria-expanded={expanded}
                className="w-full flex items-center gap-3 px-4 py-3 text-left"
              >
                <span className="w-7 h-7 shrink-0 rounded-full bg-gray-100 text-gray-600 text-sm font-semibold flex items-center justify-center">
                  {s.icon ?? i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-gray-900">{s.title}</span>
                  <span className="block text-sm text-gray-500 truncate">{s.summary}</span>
                </span>
                <StatusPill status={s.status} />
                <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
              </button>
              {expanded && s.body && <div className="px-4 pb-4 sm:pl-14">{s.body}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
