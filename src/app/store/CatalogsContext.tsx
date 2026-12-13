// Catálogos genéricos: tallas, proveedores y características.
// Se cargan con sus valores (withItems) la primera vez que una pantalla los pide.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import * as api from "../../api/catalogs.api";
import type { Catalog, CatalogItem, CatalogType } from "../types/catalog";
import { useLoadOnce } from "../hooks/useLoadOnce";

type FetchStatus = "idle" | "loading" | "success" | "error";

interface CatalogsContextValue {
  catalogs: Catalog[];
  status: FetchStatus;
  error: string | null;
  lastFetch: number | null;
  refresh: () => Promise<void>;
  ensureLoaded: () => void;
  getById: (id: string) => Catalog | undefined;
  /**
   * Catálogos activos de un tipo. Para características, solo los que aplican a alguna de
   * `categoryIds` (la categoría del producto y sus categorías padre); sin categorías = todos.
   */
  byType: (type: CatalogType, categoryIds?: string[]) => Catalog[];
  createCatalog: (body: { name: string; type: CatalogType; appliesTo?: string[] }) => Promise<Catalog>;
  updateCatalog: (id: string, body: { name?: string; appliesTo?: string[] }) => Promise<Catalog>;
  toggleCatalog: (id: string) => Promise<Catalog>;
  createItem: (catalogId: string, body: api.CatalogItemBody) => Promise<CatalogItem>;
  updateItem: (catalogId: string, itemId: string, body: api.CatalogItemBody) => Promise<CatalogItem>;
  toggleItem: (catalogId: string, itemId: string) => Promise<CatalogItem>;
  /** Todos los valores (activos e inactivos) de un catálogo, para su pantalla de detalle */
  loadAllItems: (catalogId: string) => Promise<CatalogItem[]>;
  reorderItems: (catalogId: string, ids: string[]) => Promise<void>;
}

const CatalogsContext = createContext<CatalogsContextValue | null>(null);

export function CatalogsProvider({ children }: { children: ReactNode }) {
  const [catalogs, setCatalogs] = useState<Catalog[]>([]);
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<number | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) { setStatus("loading"); setError(null); }
    try {
      const items = await api.listCatalogs({ withItems: true });
      setCatalogs(items);
      setStatus("success");
      setLastFetch(Date.now());
    } catch (e: any) {
      setError(e?.message ?? "No se pudieron cargar los catálogos");
      setStatus("error");
    }
  }, []);

  const refresh = useCallback(() => load(false), [load]);
  const ensureLoaded = useLoadOnce(refresh, status === "error");

  const getById = useCallback((id: string) => catalogs.find((c) => c.id === id), [catalogs]);

  const byType = useCallback(
    (type: CatalogType, categoryIds?: string[]) =>
      catalogs.filter(
        (c) =>
          c.type === type &&
          c.isActive &&
          (type !== "attribute" || !categoryIds || c.appliesTo.length === 0 || c.appliesTo.some((id) => categoryIds.includes(id))),
      ),
    [catalogs],
  );

  // Después de cada cambio se recarga en silencio (son pocos datos)
  const after = useCallback(async <T,>(p: Promise<T>) => { const r = await p; await load(true); return r; }, [load]);

  const value = useMemo<CatalogsContextValue>(() => ({
    catalogs, status, error, lastFetch, refresh, ensureLoaded, getById, byType,
    createCatalog: (body) => after(api.createCatalog(body)),
    updateCatalog: (id, body) => after(api.updateCatalog(id, body)),
    toggleCatalog: (id) => after(api.toggleCatalog(id)),
    createItem: (catalogId, body) => after(api.createCatalogItem(catalogId, body)),
    updateItem: (catalogId, itemId, body) => after(api.updateCatalogItem(catalogId, itemId, body)),
    toggleItem: (catalogId, itemId) => after(api.toggleCatalogItem(catalogId, itemId)),
    loadAllItems: async (catalogId) => (await api.listCatalogItems(catalogId)).items ?? [],
    reorderItems: async (catalogId, ids) => { await after(api.reorderCatalogItems(catalogId, ids)); },
  }), [catalogs, status, error, lastFetch, refresh, ensureLoaded, getById, byType, after]);

  return <CatalogsContext.Provider value={value}>{children}</CatalogsContext.Provider>;
}

export function useCatalogs() {
  const ctx = useContext(CatalogsContext);
  if (!ctx) throw new Error("useCatalogs debe usarse dentro de CatalogsProvider");
  return ctx;
}
