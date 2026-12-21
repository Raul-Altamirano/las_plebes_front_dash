// Instrucciones numeradas en lenguaje simple, con links opcionales que abren en otra pestaña.
import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';

export type HelpStep = { text: ReactNode; link?: { href: string; label: string } };

export function HelpSteps({ steps, accent = '#059669' }: { steps: HelpStep[]; accent?: string }) {
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span
            className="w-6 h-6 shrink-0 rounded-full text-white text-xs font-semibold flex items-center justify-center"
            style={{ background: accent }}
            aria-hidden
          >
            {i + 1}
          </span>
          <div className="min-w-0 text-sm text-gray-700 pt-0.5">
            <div>{s.text}</div>
            {s.link && (
              <a
                href={s.link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-sm font-medium underline-offset-2 hover:underline"
                style={{ color: accent }}
              >
                {s.link.label} <ExternalLink className="w-3.5 h-3.5" aria-hidden />
              </a>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
