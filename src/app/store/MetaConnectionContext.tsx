// Conexión de la tienda con Meta. La comparten Canales, el asistente y el Estudio:
// se pide una vez y se refresca con "Actualizar" o al cambiar algo de la conexión.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { getMetaHealth, type MetaHealth } from "../../api/channels";
import { useLoadOnce } from "../hooks/useLoadOnce";

type FetchStatus = "idle" | "loading" | "success" | "error";

interface MetaConnectionValue {
  /** Lo último que se supo; se conserva mientras se actualiza */
  health: MetaHealth | null;
  status: FetchStatus;
  error: string | null;
  lastFetch: number | null;
  refresh: () => Promise<void>;
  ensureLoaded: () => void;
}

const Context = createContext<MetaConnectionValue | null>(null);

export function MetaConnectionProvider({ children }: { children: ReactNode }) {
  const [health, setHealth] = useState<MetaHealth | null>(null);
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<number | null>(null);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++request.current; // si se pide dos veces, gana la última
    setStatus("loading"); setError(null);
    try {
      const h = await getMetaHealth();
      if (mine !== request.current) return;
      setHealth(h); setLastFetch(Date.now()); setStatus("success");
    } catch (e: any) {
      if (mine !== request.current) return;
      setError(e?.message || "No pudimos revisar la conexión"); setStatus("error");
    }
  }, []);
  const ensureLoaded = useLoadOnce(refresh, status === "error");

  const value = useMemo(() => ({ health, status, error, lastFetch, refresh, ensureLoaded }), [health, status, error, lastFetch, refresh, ensureLoaded]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useMetaConnection() {
  const v = useContext(Context);
  if (!v) throw new Error("useMetaConnection debe usarse dentro de MetaConnectionProvider");
  return v;
}
