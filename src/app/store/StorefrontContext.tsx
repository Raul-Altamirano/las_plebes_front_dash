// Home de la tienda: borrador en edición. Vive arriba de las pantallas para no perder
// los cambios sin guardar al navegar por el dash.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as api from "../../api/storefront.api";
import type { Banner, BannerContent, BannerDraft, BannerSpace, Block, StorefrontHome } from "../types/storefront";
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
  banners: Banner[];
  /** Espacios de banner que ya conoce la tienda (guardados en el borrador o publicados) */
  spaces: BannerSpace[];
  bannersStatus: FetchStatus;
  bannersError: string | null;
  ensureBanners: () => void;
  refreshBanners: () => Promise<void>;
  /** Crea o actualiza. Regresa el id. */
  saveBanner: (b: BannerDraft) => Promise<string>;
  activateBanner: (id: string, spaceId?: string) => Promise<void>;
  turnOffBanner: (id: string) => Promise<void>;
  removeBanner: (id: string) => Promise<void>;
  /** Banner abierto en el editor: vive aquí para no perderlo al cambiar de pantalla */
  editing: BannerDraft | null;
  editingDirty: boolean;
  openBanner: (b: BannerDraft | null) => void;
  editBanner: (b: BannerDraft) => void;
}

const Ctx = createContext<StorefrontContextValue | null>(null);

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const [home, setHome] = useState<StorefrontHome | null>(null);
  const [blocks, setBlocksState] = useState<Block[]>([]);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<number | null>(null);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [spaces, setSpaces] = useState<BannerSpace[]>([]);
  const [bannersStatus, setBannersStatus] = useState<FetchStatus>("idle");
  const [bannersError, setBannersError] = useState<string | null>(null);
  const [editing, setEditing] = useState<BannerDraft | null>(null);
  const [editingDirty, setEditingDirty] = useState(false);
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

  const applyBanners = useCallback((v: api.BannersView) => {
    if (!v.spaces) throw new Error("El servicio de productos todavía no tiene esta versión. Falta desplegarlo.");
    setBanners(v.items); setSpaces(v.spaces); setBannersStatus("success"); setBannersError(null);
  }, []);
  const refreshBanners = useCallback(async () => {
    setBannersStatus("loading"); setBannersError(null);
    try { applyBanners(await api.listBanners()); }
    catch (e: any) { setBannersError(e?.message ?? "No se pudieron cargar los banners"); setBannersStatus("error"); }
  }, [applyBanners]);
  const ensureBanners = useLoadOnce(refreshBanners, bannersStatus === "error");

  const saveBanner = useCallback(async (b: BannerDraft) => {
    const body: BannerContent = { name: b.name.trim(), layout: b.layout, title: b.title, slots: b.slots, startsAt: b.startsAt, endsAt: b.endsAt };
    if (b.id) { applyBanners(await api.updateBanner(b.id, { ...body, rev: b.rev ?? 1 })); return b.id; }
    const r = await api.createBanner(body);
    applyBanners(r);
    return r.id;
  }, [applyBanners]);

  const activateBanner = useCallback(async (id: string, spaceId?: string) => {
    const r = await api.setBannerActive(id, true, spaceId);
    applyBanners(r);
    if (!r.home) return;
    // Era el primer banner: el home ya trae su espacio. Si tenías cambios sin guardar, se conservan.
    if (!dirty) { apply(r.home); return; }
    const space = r.home.blocks.find((b) => b.type === "banner")!;
    setHome(r.home);
    setBlocksState((prev) => {
      if (prev.some((b) => b.id === space.id)) return prev;
      const at = prev.findIndex((b) => b.type === "hero") + 1;
      return [...prev.slice(0, at), space, ...prev.slice(at)];
    });
  }, [applyBanners, apply, dirty]);

  const openBanner = useCallback((b: BannerDraft | null) => { setEditing(b); setEditingDirty(false); }, []);
  const editBanner = useCallback((b: BannerDraft) => { setEditing(b); setEditingDirty(true); }, []);

  const setBlocks = useCallback((fn: (prev: Block[]) => Block[]) => {
    edits.current += 1;
    setBlocksState(fn); setDirty(true);
  }, []);

  const save = useCallback(async () => {
    const at = edits.current;
    const h = await api.saveDraft(blocks, home?.revision ?? 0);
    if (edits.current === at) apply(h); else setHome(h);
    void refreshBanners(); // pudo haber espacios nuevos
    return h;
  }, [blocks, home, apply, refreshBanners]);

  const publish = useCallback(async () => {
    const at = edits.current;
    // Siempre se guarda antes: se publica justo lo que estás viendo
    const saved = dirty || !home?.revision ? await api.saveDraft(blocks, home?.revision ?? 0) : home;
    if (edits.current === at) apply(saved); else setHome(saved);
    const h = await api.publishHome(saved.revision);
    if (edits.current === at) apply(h); else setHome(h);
    void refreshBanners();
    return h;
  }, [blocks, dirty, home, apply, refreshBanners]);

  const discard = useCallback(async () => {
    const h = home?.revision ? await api.discardDraft(home.revision) : await api.getHome();
    apply(h);
    void refreshBanners();
    return h;
  }, [home, apply, refreshBanners]);

  // Aviso del navegador si cierran la pestaña con cambios sin guardar
  useEffect(() => {
    if (!dirty && !editingDirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, editingDirty]);

  const value = useMemo<StorefrontContextValue>(() => ({
    home, blocks, dirty, status, error, lastFetch, refresh, ensureLoaded, setBlocks, save, publish, discard,
    banners, spaces, bannersStatus, bannersError, ensureBanners, refreshBanners, saveBanner, activateBanner,
    turnOffBanner: async (id) => applyBanners(await api.setBannerActive(id, false)),
    removeBanner: async (id) => applyBanners(await api.deleteBanner(id)),
    editing, editingDirty, openBanner, editBanner,
  }), [home, blocks, dirty, status, error, lastFetch, refresh, ensureLoaded, setBlocks, save, publish, discard, banners, spaces, bannersStatus, bannersError, ensureBanners, refreshBanners, saveBanner, activateBanner, applyBanners, editing, editingDirty, openBanner, editBanner]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStorefront() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStorefront debe usarse dentro de StorefrontProvider");
  return ctx;
}
