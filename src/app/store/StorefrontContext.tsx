// Home de la tienda: borrador en edición. Vive arriba de las pantallas para no perder
// los cambios sin guardar al navegar por el dash.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as api from "../../api/storefront.api";
import type { Block, SavedBanner, StorefrontHome } from "../types/storefront";
import { useLoadOnce } from "../hooks/useLoadOnce";

type FetchStatus = "idle" | "loading" | "success" | "error";

interface StorefrontContextValue {
  home: StorefrontHome | null;
  blocks: Block[];
  dirty: boolean;
  status: FetchStatus;
  error: string | null;
  lastFetch: number | null;
  refresh: () => Promise<void>;
  ensureLoaded: () => void;
  setBlocks: (fn: (prev: Block[]) => Block[]) => void;
  save: () => Promise<StorefrontHome>;
  publish: () => Promise<StorefrontHome>;
  discard: () => Promise<StorefrontHome>;
  banners: SavedBanner[];
  bannersStatus: FetchStatus;
  ensureBanners: () => void;
  saveBanner: (b: Parameters<typeof api.createBanner>[0]) => Promise<SavedBanner>;
  removeBanner: (id: string) => Promise<void>;
}

const Ctx = createContext<StorefrontContextValue | null>(null);

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const [home, setHome] = useState<StorefrontHome | null>(null);
  const [blocks, setBlocksState] = useState<Block[]>([]);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<number | null>(null);
  const [banners, setBanners] = useState<SavedBanner[]>([]);
  const [bannersStatus, setBannersStatus] = useState<FetchStatus>("idle");
  // Cuenta los cambios: si editas mientras se guarda, lo nuevo no se pierde
  const edits = useRef(0);

  const apply = useCallback((h: StorefrontHome) => {
    setHome(h); setBlocksState(h.blocks); setDirty(false); setLastFetch(Date.now());
  }, []);

  const refresh = useCallback(async () => {
    setStatus("loading"); setError(null);
    try { apply(await api.getHome()); setStatus("success"); }
    catch (e: any) { setError(e?.message ?? "No se pudo cargar el home"); setStatus("error"); }
  }, [apply]);
  const ensureLoaded = useLoadOnce(refresh, status === "error");

  const loadBanners = useCallback(async () => {
    setBannersStatus("loading");
    try { setBanners(await api.listBanners()); setBannersStatus("success"); }
    catch { setBannersStatus("error"); }
  }, []);
  const ensureBanners = useLoadOnce(loadBanners, bannersStatus === "error");

  const setBlocks = useCallback((fn: (prev: Block[]) => Block[]) => {
    edits.current += 1;
    setBlocksState(fn); setDirty(true);
  }, []);

  const save = useCallback(async () => {
    const at = edits.current;
    const h = await api.saveDraft(blocks, home?.revision ?? 0);
    if (edits.current === at) apply(h); else setHome(h);
    return h;
  }, [blocks, home, apply]);

  const publish = useCallback(async () => {
    const at = edits.current;
    // Siempre se guarda antes: se publica justo lo que estás viendo
    const saved = dirty || !home?.revision ? await api.saveDraft(blocks, home?.revision ?? 0) : home;
    if (edits.current === at) apply(saved); else setHome(saved);
    const h = await api.publishHome(saved.revision);
    if (edits.current === at) apply(h); else setHome(h);
    return h;
  }, [blocks, dirty, home, apply]);

  const discard = useCallback(async () => {
    const h = home?.revision ? await api.discardDraft(home.revision) : await api.getHome();
    apply(h);
    return h;
  }, [home, apply]);

  // Aviso del navegador si cierran la pestaña con cambios sin guardar
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const value = useMemo<StorefrontContextValue>(() => ({
    home, blocks, dirty, status, error, lastFetch, refresh, ensureLoaded, setBlocks, save, publish, discard,
    banners, bannersStatus, ensureBanners,
    saveBanner: async (b) => { const r = await api.createBanner(b); setBanners((p) => [r, ...p]); return r; },
    removeBanner: async (id) => { await api.deleteBanner(id); setBanners((p) => p.filter((b) => b.id !== id)); },
  }), [home, blocks, dirty, status, error, lastFetch, refresh, ensureLoaded, setBlocks, save, publish, discard, banners, bannersStatus, ensureBanners]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStorefront() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStorefront debe usarse dentro de StorefrontProvider");
  return ctx;
}
