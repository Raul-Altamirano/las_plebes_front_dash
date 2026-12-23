// Confirmar a dónde va la historia, publicarla y ver cómo salió en cada red.
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { useMetaConnection } from "../../store/MetaConnectionContext";
import { usePublishedStories } from "../../store/PublishedStoriesContext";
import { getStoryPost, publishStory, uploadStoryImage, type StoryNetwork, type StoryPost } from "../../../api/studio.api";

export interface Destination { pageId: string; pageName: string; igUsername: string | null }

const LABEL: Record<StoryNetwork, string> = { ig: "Instagram", fb: "Facebook" };
const POLL_MS = 2000;
const POLL_MAX = 45; // ~90 s
const newId = () => crypto.randomUUID();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function PublishDialog({ open, onClose: onClosed, image, networks, destination, product, price, template = "precio", retryOf, notice }: {
  open: boolean; onClose: () => void;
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<StoryPost["networks"]>({});
  const [slow, setSlow] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  // Se conservan entre intentos: si se corta la red, repetir no publica dos veces
  const attempt = useRef<{ id: string; networks: StoryNetwork[] } | null>(null);
  const uploaded = useRef<string | null>(null);
  // La primera publicación: los reintentos de una red se le suman
  const original = useRef<string | null>(null);
  const alive = useRef(true);
  const { refresh: refreshConnection } = useMetaConnection();
  const { markStale } = usePublishedStories();
  // La página activa cambió en otro lado: al cerrar se vuelve a pedir, no a media confirmación
  const pageChanged = useRef(false);
  const onClose = () => {
    if (pageChanged.current) { pageChanged.current = false; void refreshConnection(); }
    onClosed();
  };

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    if (!image) return;
    const ready = typeof image === "string";
    const url = ready ? image : URL.createObjectURL(image);
    setPreview(url); setResults({}); setError(null); setSlow(false);
    attempt.current = null; original.current = null; uploaded.current = ready ? image : null;
    return () => { if (!ready) URL.revokeObjectURL(url); };
  }, [image]);

  const started = Object.keys(results).length > 0;
  const failed = networks.filter((n) => results[n]?.status === "failed");

  const follow = async (first: StoryPost) => {
    let post = first;
    for (let i = 0; ; i++) {
      if (!alive.current) return;
      setResults((r) => ({ ...r, ...post.networks }));
      if (post.done) { attempt.current = null; return; }
      if (i >= POLL_MAX) { setSlow(true); return; }
      await wait(POLL_MS);
      try { post = await getStoryPost(post.id); } catch { /* un corte breve: se vuelve a preguntar */ }
    }
  };

  const run = async (nets: StoryNetwork[]) => {
    if (busy || !image) return;
    setBusy(true); setError(null); setSlow(false);
    try {
      if (!uploaded.current && typeof image !== "string") uploaded.current = await uploadStoryImage(image);
      attempt.current ??= { id: newId(), networks: nets };
      const parent = original.current ?? retryOf;
      const first = await publishStory({
        requestId: attempt.current.id, networks: attempt.current.networks, imageUrl: uploaded.current!,
        pageId: destination.pageId, template, product, price, ...(parent ? { retryOf: parent } : {}),
      });
      original.current ??= first.id;
      markStale();
      await follow(first);
    } catch (e: any) {
      if (e?.code === "PAGE_CHANGED" || e?.code === "NO_ACTIVE_PAGE") pageChanged.current = true;
      if (alive.current) setError(e?.message ?? "No se pudo publicar. Intenta de nuevo.");
    } finally {
      markStale();
      if (alive.current) setBusy(false);
    }
  };

  const where = (n: StoryNetwork) => (n === "ig" ? `@${destination.igUsername}` : destination.pageName);
  const allDone = started && networks.every((n) => results[n]?.status === "published");

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      {/* En celular sube desde abajo; en escritorio, al centro */}
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto max-lg:top-auto max-lg:bottom-0 max-lg:left-0 max-lg:!max-w-none max-lg:translate-x-0 max-lg:translate-y-0 max-lg:rounded-b-none max-lg:rounded-t-2xl max-lg:border-0 max-lg:duration-300 max-lg:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-lg:data-[state=open]:slide-in-from-bottom max-lg:data-[state=closed]:slide-out-to-bottom max-lg:data-[state=open]:zoom-in-100 max-lg:data-[state=closed]:zoom-out-100 max-lg:data-[state=open]:fade-in-100 max-lg:data-[state=closed]:fade-out-100">
        <DialogHeader>
          <DialogTitle>{allDone ? "Tu historia ya salió" : started && !busy && !slow ? "Así quedó tu historia" : started ? "Publicando tu historia" : "¿Publicar esta historia?"}</DialogTitle>
          <DialogDescription>
            {started ? "Dura 24 horas en cada red." : "Se publica de inmediato y la verán tus seguidores durante 24 horas."}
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

        {notice && !started && <p className="text-sm text-amber-900 bg-amber-50 rounded-lg px-3 py-2">{notice}</p>}
        {error && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
        {slow && <p className="text-sm text-amber-900 bg-amber-50 rounded-lg px-3 py-2">Está tardando más de lo normal. Puedes seguir esperando.</p>}

        <div className="flex justify-end gap-2.5">
          <button type="button" disabled={busy} onClick={onClose}
            className="min-h-[44px] px-4 rounded-lg border border-gray-200 bg-white text-sm font-semibold text-gray-700 disabled:opacity-50">
            {started ? "Cerrar" : "Cancelar"}
          </button>
          {!started && (
            <button type="button" disabled={busy || !image} onClick={() => void run(networks)}
              className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60">
              {busy ? "Publicando…" : error ? "Reintentar" : "Sí, publicar"}
            </button>
          )}
          {started && slow && !busy && (
            <button type="button" onClick={() => void run(networks)} className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold">
              Seguir esperando
            </button>
          )}
          {started && !slow && !busy && failed.length > 0 && (
            <button type="button" onClick={() => void run(failed)} className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold">
              Reintentar {failed.map((n) => LABEL[n]).join(" y ")}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
