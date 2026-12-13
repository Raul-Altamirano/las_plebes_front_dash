import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { FetchStatus } from "../store/ProductsContext"; // mismo tipo en todos

/**
 * Botón "Actualizar" de cada sección (el mismo en todo el dash).
 * Los datos de una sección se piden solo la primera vez que entras;
 * para traer lo más nuevo se usa este botón. Muestra hace cuánto se pidieron.
 */
interface RefreshButtonProps {
  status?: FetchStatus | string;
  loading?: boolean;
  lastFetch: number | null | undefined;
  onRefresh: () => unknown;
  label?: string;
}

export function RefreshButton({ status, loading, lastFetch, onRefresh, label }: RefreshButtonProps) {
  const isLoading = loading ?? status === "loading";

  // Re-render cada 30 s para que "hace X min" avance solo
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex items-center gap-2">
      {lastFetch ? (
        <span className="hidden sm:inline text-xs text-gray-400" title={new Date(lastFetch).toLocaleString("es-MX")}>
          Actualizado {timeAgo(lastFetch)}
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => void onRefresh()}
        disabled={isLoading}
        title={label ?? "Actualizar"}
        className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
        {label ?? "Actualizar"}
      </button>
    </div>
  );
}

function timeAgo(ts: number): string {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 45) return "hace un momento";
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  return new Date(ts).toLocaleDateString("es-MX", { day: "2-digit", month: "short" });
}
