// Confirmar a dónde va la historia y ver cómo sale en cada red. Se puede cerrar: la publicación sigue en PublishJobsContext.
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { jobFailed, jobPublished, jobStarted, usePublishJobs, type Destination, type PublishJob } from "../../store/PublishJobsContext";
import type { StoryNetwork } from "../../../api/studio.api";

export type { Destination };

const LABEL: Record<StoryNetwork, string> = { ig: "Instagram", fb: "Facebook" };

export function PublishDialog({ open, onClose, image, networks, destination, product, price, template = "precio", retryOf, notice }: {
  open: boolean;
  /** sent = ya se mandó a publicar (aunque siga saliendo); false = se arrepintió o no se pudo mandar */
  onClose: (sent: boolean) => void;
  /** Lo que se confirmó: lo que se ve aquí es lo que se publica. Texto = URL de una imagen ya subida */
  image: Blob | string | null;
  networks: StoryNetwork[]; destination: Destination;
  product: { id: string; name: string } | null; price: number | null;
  template?: string;
  /** Reintento de una publicación anterior */
  retryOf?: string;
  /** Aviso antes de confirmar */
  notice?: string;
}) {
  const { jobs, publish, retry, dismiss } = usePublishJobs();
  const [jobId, setJobId] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // Mientras se cierra sigue mostrando lo último, aunque la publicación ya se haya quitado
  const last = useRef<PublishJob | null>(null);
  const job = jobs.find((j) => j.id === jobId) ?? (open ? null : last.current);
  useEffect(() => { if (open) last.current = job; });

  useEffect(() => {
    if (!image) return;
    const ready = typeof image === "string";
    const url = ready ? image : URL.createObjectURL(image);
    setPreview(url); setJobId(null);
    return () => { if (!ready) URL.revokeObjectURL(url); };
  }, [image]);

  const busy = !!job?.busy, slow = !!job?.slow, error = job?.error ?? null;
  const results = job?.results ?? {};
  const started = !!job && jobStarted(job);
  const failed = job ? jobFailed(job) : [];
  const allDone = !!job && jobPublished(job);
  const sent = busy || started;

  const close = () => {
    // Ya se vio que salió, o nunca se mandó: no hace falta la tarjeta de aviso
    if (job && !busy && (allDone || !started)) dismiss(job.id);
    onClose(sent);
  };
  const confirm = () => {
    if (!image || busy) return;
    if (job) retry(job.id); else setJobId(publish({ image, networks, destination, product, price, template, retryOf }));
  };

  const where = (n: StoryNetwork) => (n === "ig" ? `@${destination.igUsername}` : destination.pageName);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      {/* En celular sube desde abajo; en escritorio, al centro */}
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto max-lg:top-auto max-lg:bottom-0 max-lg:left-0 max-lg:!max-w-none max-lg:translate-x-0 max-lg:translate-y-0 max-lg:rounded-b-none max-lg:rounded-t-2xl max-lg:border-0 max-lg:duration-300 max-lg:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-lg:data-[state=open]:slide-in-from-bottom max-lg:data-[state=closed]:slide-out-to-bottom max-lg:data-[state=open]:zoom-in-100 max-lg:data-[state=closed]:zoom-out-100 max-lg:data-[state=open]:fade-in-100 max-lg:data-[state=closed]:fade-out-100">
        <DialogHeader>
          <DialogTitle>{allDone ? "Tu historia ya salió" : started && !busy && !slow ? "Así quedó tu historia" : sent ? "Publicando tu historia" : "¿Publicar esta historia?"}</DialogTitle>
          <DialogDescription>
            {busy ? "Puedes cerrar esta ventana: sigue publicándose. Solo no cierres la página." : started ? "Dura 24 horas en cada red." : "Se publica de inmediato y la verán tus seguidores durante 24 horas."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-4 items-start">
          {preview && <img src={preview} alt="Historia que se va a publicar" className="w-28 shrink-0 rounded-lg border border-gray-200" />}
          <ul className="flex-1 min-w-0 space-y-3" aria-live="polite">
            {networks.map((n) => {
              const r = results[n];
              return (
                <li key={n} className="flex gap-2.5 text-sm">
                  <span className="mt-0.5 shrink-0">
                    {r?.status === "published" ? <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      : r?.status === "failed" ? <XCircle className="w-5 h-5 text-red-600" />
                      : r?.status === "unknown" ? <AlertTriangle className="w-5 h-5 text-amber-600" />
                      : busy ? <Loader2 className="w-5 h-5 animate-spin text-gray-500" />
                      : <span className="block w-5 h-5 rounded-full border-2 border-gray-300" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-gray-900">{LABEL[n]}</span>
                    <span className="block text-gray-600 break-words">{where(n)}</span>
                    {r?.status === "published" && <span className="block text-emerald-700">Publicada</span>}
                    {r?.error && <span className={`block ${r.status === "unknown" ? "text-amber-800" : "text-red-700"}`}>{r.error}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {notice && !sent && <p className="text-sm text-amber-900 bg-amber-50 rounded-lg px-3 py-2">{notice}</p>}
        {error && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        {slow && <p className="text-sm text-amber-900 bg-amber-50 rounded-lg px-3 py-2">Está tardando más de lo normal. Puedes seguir esperando.</p>}

        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={close}
            className="min-h-[44px] px-4 rounded-lg border border-gray-200 bg-white text-sm font-semibold text-gray-700 disabled:opacity-50">
            {sent ? "Cerrar" : "Cancelar"}
          </button>
          {!sent && (
            <button type="button" disabled={!image} onClick={confirm}
              className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60">
              {error ? "Reintentar" : "Sí, publicar"}
            </button>
          )}
          {started && !busy && (slow || error) && (
            <button type="button" onClick={confirm} className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold">
              {slow ? "Seguir esperando" : "Reintentar"}
            </button>
          )}
          {started && !slow && !error && !busy && failed.length > 0 && (
            <button type="button" onClick={confirm} className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold">
              Reintentar {failed.map((n) => LABEL[n]).join(" y ")}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
