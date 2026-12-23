// Tarjetas chicas con cómo va lo que se está publicando, para cuando ya se cerró la ventana.
import { AlertTriangle, CheckCircle2, Loader2, X, XCircle } from "lucide-react";
import { jobFailed, jobPublished, jobStarted, usePublishJobs, type PublishJob } from "../../store/PublishJobsContext";
import type { StoryNetwork } from "../../../api/studio.api";

const NAME: Record<StoryNetwork, string> = { ig: "Instagram", fb: "Facebook" };

function describe(j: PublishJob) {
  const nets = j.networks.map((n) => {
    const s = j.results[n]?.status;
    return `${NAME[n]} ${s === "published" ? "lista" : s === "failed" ? "falló" : s === "unknown" ? "sin confirmar" : j.busy ? "en proceso" : "pendiente"}`;
  }).join(" · ");
  if (j.busy) return { icon: <Loader2 className="w-5 h-5 shrink-0 animate-spin text-gray-500" />, title: "Publicando…", text: nets, hint: "No cierres esta página hasta que termine.", retry: null };
  if (jobPublished(j)) return { icon: <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />, title: "Ya salió", text: `En ${j.networks.map((n) => NAME[n]).join(" y ")}`, hint: null, retry: null };
  if (j.error) return { icon: <XCircle className="w-5 h-5 shrink-0 text-red-600" />, title: jobStarted(j) ? "Se cortó" : "No se publicó", text: j.error, hint: null, retry: "Reintentar" };
  if (j.slow) return { icon: <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />, title: "Está tardando", text: nets, hint: null, retry: "Seguir esperando" };
  const failed = jobFailed(j);
  if (failed.length) {
    return { icon: <XCircle className="w-5 h-5 shrink-0 text-red-600" />, title: `Falló ${failed.map((n) => NAME[n]).join(" y ")}`, text: j.results[failed[0]]?.error ?? nets, hint: null, retry: "Reintentar" };
  }
  return { icon: <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />, title: "No supimos si salió", text: "Revísala en Publicadas antes de repetirla.", hint: null, retry: null };
}

export function PublishCards({ onSee }: { /** Abrir Publicadas; sin esto no sale el botón */ onSee?: () => void }) {
  const { jobs, retry, dismiss } = usePublishJobs();
  if (!jobs.length) return null;
  return (
    <ul className="space-y-2" aria-label="Publicaciones en proceso">
      {jobs.map((j) => {
        const d = describe(j);
        const link = "min-h-[44px] lg:min-h-[36px] text-[13px] font-semibold text-emerald-700 underline underline-offset-2";
        return (
          <li key={j.id} className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-xl">
            <img src={j.preview} alt="" className="w-9 shrink-0 aspect-[9/16] rounded-md object-cover bg-gray-100" />
            <div className="min-w-0 flex-1">
              <div aria-live="polite">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">{d.icon}<span className="min-w-0 truncate">{d.title}{j.product ? ` · ${j.product.name}` : ""}</span></p>
                <p className="text-[13px] text-gray-600">{d.text}</p>
              </div>
              {d.hint && <p className="text-xs text-gray-500">{d.hint}</p>}
              {!j.busy && (d.retry || onSee) && (
                <div className="flex gap-4">
                  {d.retry && <button type="button" onClick={() => retry(j.id)} className={link}>{d.retry}</button>}
                  {onSee && jobStarted(j) && <button type="button" onClick={() => { if (!d.retry) dismiss(j.id); onSee(); }} className={link}>Ver en Publicadas</button>}
                </div>
              )}
            </div>
            {!j.busy && <button type="button" aria-label="Quitar aviso" onClick={() => dismiss(j.id)} className="self-start w-11 h-11 -m-1.5 shrink-0 flex items-center justify-center text-gray-500 hover:text-gray-800"><X className="w-4 h-4" /></button>}
          </li>
        );
      })}
    </ul>
  );
}
