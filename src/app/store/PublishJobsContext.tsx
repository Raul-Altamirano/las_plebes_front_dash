// Historias que se están publicando. Vive arriba de las pantallas: se puede cerrar la ventana o cambiar de sección
// y la publicación sigue. Instagram termina de salir porque aquí se le sigue preguntando, así que la página debe seguir abierta.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getStoryPost, publishStory, uploadStoryImage, type StoryNetwork, type StoryPost } from "../../api/studio.api";
import { useMetaConnection } from "./MetaConnectionContext";
import { usePublishedStories } from "./PublishedStoriesContext";

export interface Destination { pageId: string; pageName: string; igUsername: string | null }
export interface PublishInput {
  /** Texto = URL de una imagen ya subida */
  image: Blob | string;
  networks: StoryNetwork[]; destination: Destination;
  product: { id: string; name: string } | null; price: number | null;
  template: string;
  /** Reintento de una publicación anterior */
  retryOf?: string;
}
export interface PublishJob extends PublishInput {
  id: string;
  preview: string;
  busy: boolean;
  /** Tardó más de lo normal: se dejó de preguntar */
  slow: boolean;
  error: string | null;
  results: StoryPost["networks"];
}

const POLL_MS = 2000;
const POLL_MAX = 45; // ~90 s
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const jobStarted = (j: PublishJob) => Object.keys(j.results).length > 0;
export const jobFailed = (j: PublishJob) => j.networks.filter((n) => j.results[n]?.status === "failed");
export const jobPublished = (j: PublishJob) => jobStarted(j) && j.networks.every((n) => j.results[n]?.status === "published");

interface Value {
  jobs: PublishJob[];
  /** Empieza a publicar y regresa el id para seguirla */
  publish: (input: PublishInput) => string;
  /** Repite todo si no salió nada, solo las redes que fallaron, o sigue esperando si tardó */
  retry: (id: string) => void;
  dismiss: (id: string) => void;
}
const Context = createContext<Value | null>(null);

export function PublishJobsProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<PublishJob[]>([]);
  const all = useRef(new Map<string, PublishJob>());
  // Se conservan entre intentos: si se corta la red, repetir no publica dos veces
  const memory = useRef(new Map<string, { attempt: { id: string; networks: StoryNetwork[] } | null; uploaded: string | null; original: string | null }>());
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const { markStale } = usePublishedStories();
  const { refresh: refreshConnection } = useMetaConnection();
  // La página activa cambió en otro lado: se vuelve a pedir al cerrar, no a media confirmación
  const pageChanged = useRef(new Set<string>());

  const sync = () => { if (alive.current) setJobs([...all.current.values()]); };
  const patch = (id: string, p: Partial<PublishJob>) => {
    const j = all.current.get(id);
    if (j) { all.current.set(id, { ...j, ...p }); sync(); }
  };

  const run = useCallback(async (id: string, nets: StoryNetwork[]) => {
    const job = all.current.get(id), m = memory.current.get(id);
    if (!job || !m || job.busy) return;
    patch(id, { busy: true, error: null, slow: false });
    try {
      if (!m.uploaded) m.uploaded = typeof job.image === "string" ? job.image : await uploadStoryImage(job.image);
      m.attempt ??= { id: crypto.randomUUID(), networks: nets };
      const parent = m.original ?? job.retryOf;
      let post = await publishStory({
        requestId: m.attempt.id, networks: m.attempt.networks, imageUrl: m.uploaded, pageId: job.destination.pageId,
        template: job.template, product: job.product, price: job.price, ...(parent ? { retryOf: parent } : {}),
      });
      m.original ??= post.id;
      for (let i = 0; ; i++) {
        if (!alive.current) return;
        patch(id, { results: { ...all.current.get(id)?.results, ...post.networks } });
        if (post.done) { m.attempt = null; break; }
        if (i >= POLL_MAX) { patch(id, { slow: true }); break; }
        await wait(POLL_MS);
        try { post = await getStoryPost(post.id); } catch { /* un corte breve: se vuelve a preguntar */ }
      }
    } catch (e: any) {
      if (e?.code === "PAGE_CHANGED" || e?.code === "NO_ACTIVE_PAGE") pageChanged.current.add(id);
      patch(id, { error: e?.message ?? "No se pudo publicar. Intenta de nuevo." });
    } finally {
      markStale();
      patch(id, { busy: false });
    }
  }, [markStale]);

  const publish = useCallback((input: PublishInput) => {
    const id = crypto.randomUUID();
    const ready = typeof input.image === "string";
    all.current.set(id, { ...input, id, preview: ready ? (input.image as string) : URL.createObjectURL(input.image as Blob), busy: false, slow: false, error: null, results: {} });
    memory.current.set(id, { attempt: null, uploaded: null, original: null });
    void run(id, input.networks);
    return id;
  }, [run]);

  const retry = useCallback((id: string) => {
    const j = all.current.get(id);
    if (!j) return;
    const failed = jobFailed(j);
    // A medias (se cortó o tardó): se repite el mismo intento. Si terminó: solo lo que falló
    void run(id, memory.current.get(id)?.attempt ? j.networks : failed.length ? failed : j.networks);
  }, [run]);

  const dismiss = useCallback((id: string) => {
    const j = all.current.get(id);
    if (!j || j.busy) return;
    if (typeof j.image !== "string") URL.revokeObjectURL(j.preview);
    all.current.delete(id); memory.current.delete(id);
    if (pageChanged.current.delete(id)) void refreshConnection();
    sync();
  }, [refreshConnection]);

  // Aviso del navegador si la cierran a media publicación (iPhone no lo muestra)
  const running = jobs.some((j) => j.busy);
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  const value = useMemo(() => ({ jobs, publish, retry, dismiss }), [jobs, publish, retry, dismiss]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePublishJobs() {
  const v = useContext(Context);
  if (!v) throw new Error("usePublishJobs debe usarse dentro de PublishJobsProvider");
  return v;
}
