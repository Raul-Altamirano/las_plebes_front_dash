// Planeación · Encargos: se cargan al entrar a la sección (lista + resumen) y se refrescan con "Actualizar".
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import * as api from "../services/planningApi";
import type { PlanningRequest, PlanningSummary, RequestBody, RequestStatus } from "../types/planning";
import { useLoadOnce } from "../hooks/useLoadOnce";

type FetchStatus = "idle" | "loading" | "success" | "error";

interface PlanningContextValue {
  requests: PlanningRequest[];
  total: number;
  summary: PlanningSummary | null;
  status: FetchStatus;
  error: string | null;
  lastFetch: number | null;
  refresh: () => Promise<void>;
  ensureLoaded: () => void;
  getById: (id: string) => PlanningRequest | undefined;
  fetchOne: (id: string) => Promise<PlanningRequest>;
  createRequest: (body: RequestBody) => Promise<PlanningRequest>;
  updateRequest: (id: string, body: Partial<RequestBody>) => Promise<PlanningRequest>;
  changeStatus: (id: string, body: { status: RequestStatus; reason?: string; orderNumber?: string }) => Promise<PlanningRequest>;
}

const PlanningContext = createContext<PlanningContextValue | null>(null);

export function PlanningProvider({ children }: { children: ReactNode }) {
  const [requests, setRequests] = useState<PlanningRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<PlanningSummary | null>(null);
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<number | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) { setStatus("loading"); setError(null); }
    try {
      const [list, sum] = await Promise.all([api.listRequests({ limit: 100 }), api.getSummary()]);
      setRequests(list.items);
      setTotal(list.total);
      setSummary(sum);
      setStatus("success");
      setLastFetch(Date.now());
    } catch (e: any) {
      setError(e?.message ?? "No se pudieron cargar los encargos");
      setStatus("error");
    }
  }, []);

  const refresh = useCallback(() => load(false), [load]);
  const ensureLoaded = useLoadOnce(refresh, status === "error");

  const upsert = useCallback((r: PlanningRequest) => {
    setRequests((prev) => {
      const i = prev.findIndex((x) => x.id === r.id);
      if (i === -1) return [r, ...prev];
      const next = [...prev]; next[i] = r; return next;
    });
  }, []);

  // Después de cada cambio: actualizar el encargo en memoria y recargar el resumen en silencio
  const after = useCallback(async (p: Promise<PlanningRequest>) => {
    const r = await p;
    upsert(r);
    api.getSummary().then(setSummary).catch(() => {});
    return r;
  }, [upsert]);

  const value = useMemo<PlanningContextValue>(() => ({
    requests, total, summary, status, error, lastFetch, refresh, ensureLoaded,
    getById: (id) => requests.find((r) => r.id === id),
    fetchOne: async (id) => { const r = await api.getRequest(id); upsert(r); return r; },
    createRequest: (body) => after(api.createRequest(body)),
    updateRequest: (id, body) => after(api.updateRequest(id, body)),
    changeStatus: (id, body) => after(api.changeRequestStatus(id, body)),
  }), [requests, total, summary, status, error, lastFetch, refresh, ensureLoaded, upsert, after]);

  return <PlanningContext.Provider value={value}>{children}</PlanningContext.Provider>;
}

export function usePlanning() {
  const ctx = useContext(PlanningContext);
  if (!ctx) throw new Error("usePlanning debe usarse dentro de PlanningProvider");
  return ctx;
}
