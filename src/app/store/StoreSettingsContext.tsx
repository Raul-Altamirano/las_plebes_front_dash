// "Mi tienda". Vive arriba de las pantallas para no perder lo escrito al navegar por el dash.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as api from "../../api/storefront.api";
import type { StoreSettings, StoreSettingsView } from "../types/storeSettings";
import { useLoadOnce } from "../hooks/useLoadOnce";

interface Value {
  view: StoreSettingsView | null;
  form: StoreSettings | null;
  dirty: boolean;
  status: "idle" | "loading" | "success" | "error";
  error: string | null;
  lastFetch: number | null;
  ensureLoaded: () => void;
  refresh: () => Promise<void>;
  change: (fn: (prev: StoreSettings) => StoreSettings) => void;
  undo: () => void;
  save: () => Promise<void>;
}

const Ctx = createContext<Value | null>(null);

export function StoreSettingsProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<StoreSettingsView | null>(null);
  const [form, setForm] = useState<StoreSettings | null>(null);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<Value["status"]>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<number | null>(null);
  const edits = useRef(0); // si escribes mientras se guarda, lo nuevo no se pierde

  const apply = useCallback((v: StoreSettingsView) => { setView(v); setForm(v.settings); setDirty(false); setLastFetch(Date.now()); }, []);

  const refresh = useCallback(async () => {
    setStatus("loading"); setError(null);
    try { apply(await api.getSettings()); setStatus("success"); }
    catch (e: any) {
      setError(e?.status === 404 ? "El servicio de productos todavía no tiene esta versión. Falta desplegarlo." : e?.message ?? "No se pudieron cargar los datos de la tienda");
      setStatus("error");
    }
  }, [apply]);
  const ensureLoaded = useLoadOnce(refresh, status === "error");

  const change = useCallback((fn: (prev: StoreSettings) => StoreSettings) => {
    edits.current += 1;
    setForm((prev) => (prev ? fn(prev) : prev)); setDirty(true);
  }, []);
  const undo = useCallback(() => { if (view) { setForm(view.settings); setDirty(false); } }, [view]);

  const save = useCallback(async () => {
    if (!form || !view) return;
    const at = edits.current;
    const v = await api.saveSettings(form, view.revision);
    if (edits.current === at) apply(v); else setView(v);
  }, [form, view, apply]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const value = useMemo(() => ({ view, form, dirty, status, error, lastFetch, ensureLoaded, refresh, change, undo, save }),
    [view, form, dirty, status, error, lastFetch, ensureLoaded, refresh, change, undo, save]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStoreSettings() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStoreSettings debe usarse dentro de StoreSettingsProvider");
  return ctx;
}
