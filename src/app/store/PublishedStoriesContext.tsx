// Estudio › Publicadas: cada filtro se pide la primera vez que se abre y se queda guardado.
// Se refresca con "Actualizar", después de publicar y mientras una historia sigue saliendo.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { listStories, type PublishedRange, type PublishedStory } from "../../api/studio.api";
import { isLive } from "../components/studio/storyState";

export interface StoryList {
  items: PublishedStory[];
  next: string | null;
  loading: boolean;
  error: string | null;
  lastFetch: number | null;
}
const EMPTY: StoryList = { items: [], next: null, loading: false, error: null, lastFetch: null };
const PAGE_SIZE = 30; // el de la lambda
type Lists = Record<PublishedRange, StoryList>;

interface PublishedStoriesValue {
  lists: Lists;
  /** Cuántas siguen en vivo; null = todavía no se ha pedido */
  liveCount: (now: number) => number | null;
  /** Pide el filtro solo si no se tiene (o si algo cambió desde entonces) */
  ensureLoaded: (range: PublishedRange) => void;
  /** silent = sin mostrar "cargando" */
  refresh: (range: PublishedRange, silent?: boolean) => Promise<void>;
  loadMore: (range: PublishedRange) => Promise<void>;
  /** Se publicó algo: la próxima vez que se abra la lista, se vuelve a pedir */
  markStale: () => void;
}

const Context = createContext<PublishedStoriesValue | null>(null);

export function PublishedStoriesProvider({ children }: { children: ReactNode }) {
  const [lists, setLists] = useState<Lists>({ live: EMPTY, "7d": EMPTY, all: EMPTY });
  const [serverLive, setServerLive] = useState<number | null>(null);
  const current = useRef(lists);
  current.current = lists;
  const fresh = useRef(new Set<PublishedRange>());
  const requests = useRef<Record<PublishedRange, number>>({ live: 0, "7d": 0, all: 0 });

  const fetchList = useCallback(async (range: PublishedRange, { more = false, silent = false } = {}) => {
    const mine = ++requests.current[range];
    const before = more ? current.current[range].next : null;
    fresh.current.add(range);
    const patch = (p: Partial<StoryList>) => setLists((l) => ({ ...l, [range]: { ...l[range], ...p } }));
    patch(silent ? { error: null } : { loading: true, error: null });
    try {
      const r = await listStories(range, before);
      if (mine !== requests.current[range]) return;
      setServerLive(r.liveCount);
      setLists((l) => {
        // La misma historia puede estar en otro filtro: ahí también queda al día
        const byId = new Map(r.items.map((i) => [i.id, i]));
        const next = Object.fromEntries(Object.entries(l).map(([k, v]) => [k, { ...v, items: v.items.map((i) => byId.get(i.id) ?? i) }])) as Lists;
        const old = more ? next[range].items : [];
        next[range] = {
          items: [...old, ...r.items.filter((i) => !old.some((o) => o.id === i.id))],
          next: r.nextBefore, loading: false, error: null, lastFetch: more ? l[range].lastFetch : Date.now(),
        };
        return next;
      });
    } catch (e: any) {
      if (mine !== requests.current[range]) return;
      fresh.current.delete(range); // al volver a entrar se intenta otra vez
      patch({ loading: false, error: e?.message ?? "No se pudieron cargar tus historias." });
    }
  }, []);

  const markStale = useCallback(() => fresh.current.clear(), []);
  const refresh = useCallback((range: PublishedRange, silent = false) => {
    markStale(); // los otros filtros se piden de nuevo al abrirlos
    return fetchList(range, { silent });
  }, [fetchList, markStale]);
  const loadMore = useCallback((range: PublishedRange) => fetchList(range, { more: true }), [fetchList]);
  const ensureLoaded = useCallback((range: PublishedRange) => { if (!fresh.current.has(range)) void fetchList(range); }, [fetchList]);

  const liveCount = useCallback((now: number) => {
    if (serverLive === null || serverLive > PAGE_SIZE) return serverLive;
    return new Set(Object.values(lists).flatMap((l) => l.items).filter((s) => isLive(s, now)).map((s) => s.id)).size;
  }, [lists, serverLive]);

  const value = useMemo(() => ({ lists, liveCount, ensureLoaded, refresh, loadMore, markStale }), [lists, liveCount, ensureLoaded, refresh, loadMore, markStale]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePublishedStories() {
  const v = useContext(Context);
  if (!v) throw new Error("usePublishedStories debe usarse dentro de PublishedStoriesProvider");
  return v;
}
