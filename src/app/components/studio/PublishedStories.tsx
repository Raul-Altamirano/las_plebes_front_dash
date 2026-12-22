// Estudio › Publicadas: historias publicadas, cómo está cada red y cuánto le queda. Sin métricas todavía.
import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, ImageOff, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { RefreshButton } from "../RefreshButton";
import { PublishDialog, type Destination } from "./PublishDialog";
import { getStoryPost, listStories, type PublishedNetwork, type PublishedRange, type PublishedStory, type StoryNetwork } from "../../../api/studio.api";

const NETS: { id: StoryNetwork; label: string }[] = [{ id: "ig", label: "Instagram" }, { id: "fb", label: "Facebook" }];
const RANGES: { id: PublishedRange; label: string }[] = [{ id: "live", label: "En vivo" }, { id: "7d", label: "Últimos 7 días" }, { id: "all", label: "Todas" }];
const TEMPLATES: Record<string, string> = { precio: "Producto con precio" };
const HOUR = 3_600_000;
const POLL_MS = 3000;
const POLL_MAX = 20;

type NetState = "live" | "expired" | "removed" | "failed" | "unknown" | "pending";
const LOOK: Record<NetState, { dot: string; text: string }> = {
  live: { dot: "bg-emerald-600", text: "text-emerald-800" },
  expired: { dot: "bg-gray-400", text: "text-gray-600" },
  removed: { dot: "bg-gray-400", text: "text-gray-600" },
  failed: { dot: "bg-red-600", text: "text-red-700" },
  unknown: { dot: "bg-amber-500", text: "text-amber-800" },
  pending: { dot: "bg-blue-500", text: "text-blue-700" },
};

function stateOf(n: PublishedNetwork, now: number): NetState {
  if (n.status === "failed" || n.status === "unknown") return n.status;
  if (n.status !== "published") return "pending";
  if (n.expiresAt && Date.parse(n.expiresAt) <= now) return "expired";
  return n.removedAt ? "removed" : "live";
}

function left(iso: string | null, now: number) {
  const min = iso ? Math.max(1, Math.round((Date.parse(iso) - now) / 60_000)) : 0;
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h`;
}
function ago(iso: string, now: number) {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  if (min < 48 * 60) return `hace ${Math.floor(min / 60)} h`;
  return `hace ${Math.floor(min / 1440)} días`;
}
function netText(n: PublishedNetwork, now: number) {
  switch (stateOf(n, now)) {
    case "live": return `En vivo · expira en ${left(n.expiresAt, now)}`;
    case "expired": return `Expirada ${ago(n.expiresAt!, now)}`;
    case "removed": return "Eliminada";
    case "failed": return "Falló";
    case "unknown": return "No supimos si salió";
    default: return "Publicando…";
  }
}

const present = (s: PublishedStory) => NETS.filter((n) => s.networks[n.id]).map((n) => ({ ...n, net: s.networks[n.id]! }));
const nameOf = (s: PublishedStory) => s.product?.name || "Historia";
const money = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
/** El link de Meta; si no lo dio, las historias del perfil o la página */
const linkOf = (s: PublishedStory, id: StoryNetwork, n: PublishedNetwork) =>
  n.url ?? (id === "fb" ? `https://www.facebook.com/${encodeURIComponent(s.pageId)}` : n.username ? `https://www.instagram.com/stories/${encodeURIComponent(n.username)}/` : null);

function Picture({ story, className }: { story: PublishedStory; className: string }) {
  const [broken, setBroken] = useState(false);
  return broken
    ? <span className={`${className} shrink-0 aspect-[9/16] rounded-lg bg-gray-100 flex items-center justify-center text-gray-400`}><ImageOff className="w-5 h-5" aria-label="La imagen ya no está" /></span>
    : <img src={story.imageUrl} alt="" loading="lazy" onError={() => setBroken(true)} className={`${className} shrink-0 aspect-[9/16] rounded-lg object-cover bg-gray-100`} />;
}

function NetLine({ label, net, now }: { label: string; net: PublishedNetwork; now: number }) {
  const look = LOOK[stateOf(net, now)];
  return (
    <span className="flex items-start gap-2 text-[13px]">
      <span className="w-[68px] shrink-0 font-semibold text-gray-700">{label}</span>
      <span className={`mt-[5px] w-2 h-2 shrink-0 rounded-full ${look.dot}`} />
      <span className={`min-w-0 ${look.text}`}>{netText(net, now)}</span>
    </span>
  );
}

interface Pending { story: PublishedStory; networks: StoryNetwork[]; retryOf?: string; notice?: string }

export function PublishedStories({ destination, canPublish, onEdit, onLiveCount, onCreate }: {
  destination: Destination | null; canPublish: boolean;
  onEdit: (productId: string) => void; onLiveCount: (n: number) => void; onCreate: () => void;
}) {
  const [range, setRange] = useState<PublishedRange>("7d");
  const [items, setItems] = useState<PublishedStory[]>([]);
  const [liveCount, setLiveCount] = useState<number | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<number | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false); // detalle en móvil
  const [toPublish, setToPublish] = useState<Pending | null>(null);
  const [now, setNow] = useState(Date.now);
  const request = useRef(0);
  const polls = useRef(0);

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id); }, []);

  const load = useCallback(async (before?: string | null, silent = false) => {
    const mine = ++request.current; // si cambian de filtro a media carga, gana la última
    if (!silent) setLoading(true);
    setError(null);
    try {
      const r = await listStories(range, before);
      if (mine !== request.current) return;
      setItems((old) => (before ? [...old, ...r.items.filter((i) => !old.some((o) => o.id === i.id))] : r.items));
      setNext(r.nextBefore); setLiveCount(r.liveCount); onLiveCount(r.liveCount);
      setNow(Date.now()); setLastFetch(Date.now());
    } catch (e: any) {
      if (mine === request.current) setError(e?.message ?? "No se pudieron cargar tus historias.");
    } finally {
      if (mine === request.current) setLoading(false);
    }
  }, [range, onLiveCount]);

  useEffect(() => { setItems([]); setNext(null); polls.current = 0; void load(); return () => { request.current++; }; }, [load]);

  // Las que siguen "Publicando…" se consultan hasta que terminen (así Instagram termina de salir)
  useEffect(() => {
    const ids = [...new Set(items.flatMap((s) => present(s).filter((n) => stateOf(n.net, Date.now()) === "pending").map((n) => n.net.postId)))];
    if (!ids.length || !canPublish || toPublish || polls.current >= POLL_MAX) return;
    let current = true; // si cambian de filtro mientras se consulta, no recarga el anterior
    const id = setTimeout(async () => {
      polls.current++;
      await Promise.allSettled(ids.map(getStoryPost));
      if (current) void load(null, true);
    }, POLL_MS);
    return () => { current = false; clearTimeout(id); };
  }, [items, canPublish, toPublish, load]);

  const story = items.find((s) => s.id === selected) ?? items[0] ?? null;

  const open = (s: PublishedStory) => {
    setSelected(s.id);
    if (!window.matchMedia("(min-width: 1024px)").matches) setSheet(true);
  };
  const ask = (p: Pending) => { setSheet(false); setToPublish(p); };

  const detail = (s: PublishedStory) => {
    const nets = present(s);
    const anyLive = nets.some((n) => stateOf(n.net, now) === "live");
    const available = nets.map((n) => n.id).filter((id) => destination && (id === "fb" || destination.igUsername));
    // Reintentar completa la misma historia: solo el mismo día y en la misma página
    const canRetry = canPublish && destination?.pageId === s.pageId && now - Date.parse(s.createdAt) < 24 * HOUR;
    const secondary = "min-h-[44px] px-3.5 rounded-lg border border-gray-200 bg-white text-[13px] font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 inline-flex items-center gap-1.5";
    const primary = "min-h-[44px] px-3.5 rounded-lg bg-emerald-700 text-white text-[13px] font-semibold disabled:opacity-50";
    return (
      <div className="space-y-4">
        <div className="flex gap-3.5 items-start">
          <Picture key={s.id} story={s} className="w-[108px]" />
          <div className="min-w-0 space-y-1 text-[13px] text-gray-600">
            <p className="text-lg font-bold text-gray-900 leading-tight break-words">{nameOf(s)}</p>
            {s.template && <p>{TEMPLATES[s.template] ?? s.template}</p>}
            {s.price !== null && <p>{money(s.price)}</p>}
            <p>Publicada {ago(s.createdAt, now)}</p>
          </div>
        </div>
        <ul className="space-y-2">
          {nets.map(({ id, label, net }) => {
            const st = stateOf(net, now);
            const url = st === "live" ? linkOf(s, id, net) : null;
            const retry = (st === "failed" || st === "unknown") && canRetry && available.includes(id);
            return (
              <li key={id} className="rounded-lg bg-gray-50 p-3 space-y-2">
                <NetLine label={label} net={net} now={now} />
                <p className="text-xs text-gray-500 break-words">{id === "ig" ? (net.username ? `@${net.username}` : null) : s.pageName}</p>
                {st === "removed" && <p className="text-[13px] text-gray-600">Ya no está en {label}: la borraron desde la app.</p>}
                {(st === "failed" || st === "unknown") && net.error && <p className={`text-[13px] break-words ${LOOK[st].text}`}>{net.error}</p>}
                {url && <a href={url} target="_blank" rel="noopener noreferrer" className={secondary}>Ver en {label}<ExternalLink className="w-3.5 h-3.5" /></a>}
                {retry && (
                  <button type="button" className={primary} onClick={() => ask({
                    story: s, networks: [id], retryOf: s.id,
                    notice: st === "unknown" ? `Revisa primero en ${label} que no haya salido, para no publicarla dos veces.` : undefined,
                  })}>Reintentar en {label}</button>
                )}
              </li>
            );
          })}
        </ul>
        {canPublish && (
          <div className="border-t border-gray-100 pt-3.5 space-y-2">
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!available.length} className={anyLive ? secondary : primary} onClick={() => ask({
                story: s, networks: available,
                notice: s.price !== null ? `La imagen lleva impreso el precio de ese día: ${money(s.price)}. Si cambió, usa "Editar antes".` : undefined,
              })}>Publicar de nuevo</button>
              {s.product?.id && <button type="button" className={secondary} onClick={() => { setSheet(false); onEdit(s.product!.id!); }}>Editar antes</button>}
            </div>
            {!available.length && <p className="text-xs text-gray-500">Para publicar de nuevo, revisa tu conexión en Canales → Meta.</p>}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filtro" className="flex flex-wrap gap-2 flex-1">
          {RANGES.map((r) => (
            <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => setRange(r.id)}
              className={`min-h-[40px] px-3.5 rounded-full border text-[13px] font-semibold ${range === r.id ? "bg-gray-900 border-gray-900 text-white" : "bg-white border-gray-200 text-gray-700"}`}>
              {r.label}{r.id === "live" && liveCount !== null && ` · ${liveCount}`}
            </button>
          ))}
        </div>
        <RefreshButton loading={loading} lastFetch={lastFetch} onRefresh={() => { polls.current = 0; return load(); }} />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">
          {error} <button type="button" onClick={() => void load()} className="font-semibold underline">Reintentar</button>
        </p>
      )}

      {items.length === 0 ? (
        loading ? <p className="flex items-center gap-2 py-10 justify-center text-sm text-gray-600"><Loader2 className="w-4 h-4 animate-spin" />Cargando tus historias…</p>
        : !error && (
          <div className="bg-white border border-gray-200 rounded-xl py-12 px-6 text-center space-y-3">
            <p className="text-sm text-gray-600">{range === "live" ? "No tienes historias en vivo." : range === "7d" ? "No publicaste historias en los últimos 7 días." : "Todavía no has publicado historias."}</p>
            <button type="button" onClick={onCreate} className="min-h-[44px] px-4 rounded-lg bg-emerald-700 text-white text-sm font-semibold">Crear historia</button>
          </div>
        )
      ) : (
        <div className="grid gap-5 items-start lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4 min-w-0">
            <ul className="grid gap-3 xl:grid-cols-2">
              {items.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => open(s)} aria-current={story?.id === s.id}
                    className={`w-full h-full flex gap-3.5 p-3 text-left bg-white rounded-xl border border-gray-200 ${story?.id === s.id ? "lg:border-emerald-600 lg:ring-1 lg:ring-emerald-600" : "hover:border-gray-300"}`}>
                    <Picture story={s} className="w-[72px]" />
                    <span className="min-w-0 flex-1 space-y-1.5">
                      <span className="block text-[15px] font-bold text-gray-900 break-words leading-tight">{nameOf(s)}</span>
                      <span className="block text-xs text-gray-500">{s.template ? `${TEMPLATES[s.template] ?? s.template} · ` : ""}{ago(s.createdAt, now)}</span>
                      {present(s).map((n) => <NetLine key={n.id} label={n.label} net={n.net} now={now} />)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {next && <button type="button" disabled={loading} onClick={() => void load(next)} className="w-full min-h-[44px] rounded-lg border border-gray-200 bg-white text-sm font-semibold text-gray-700 disabled:opacity-50">{loading ? "Cargando…" : "Ver más"}</button>}
          </div>
          {story && <section aria-label="Detalle" className="hidden lg:block sticky top-4 bg-white border border-gray-200 rounded-xl p-4">{detail(story)}</section>}
        </div>
      )}

      <Dialog open={sheet && !!story} onOpenChange={setSheet}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Historia publicada</DialogTitle>
            <DialogDescription className="sr-only">Estado en cada red y acciones</DialogDescription>
          </DialogHeader>
          {story && detail(story)}
        </DialogContent>
      </Dialog>

      {destination && toPublish && (
        <PublishDialog open onClose={() => { setToPublish(null); polls.current = 0; void load(null, true); }}
          image={toPublish.story.imageUrl} networks={toPublish.networks} destination={destination}
          product={toPublish.story.product?.id ? { id: toPublish.story.product.id, name: nameOf(toPublish.story) } : null}
          price={toPublish.story.price} template={toPublish.story.template ?? undefined} retryOf={toPublish.retryOf} notice={toPublish.notice} />
      )}
    </div>
  );
}
