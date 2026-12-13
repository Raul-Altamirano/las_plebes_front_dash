// Selectores que salen de los catálogos de la tienda: tallas, colores y proveedores.
// Lo que se escoge del catálogo sale del catálogo (no se escribe a mano).
import { useCatalogs } from "../../store/CatalogsContext";
import { useColorsStore } from "../../store/ColorsContext";
import { useEnsureLoaded } from "../../hooks/useEnsureLoaded";

export const selectCls =
  "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white disabled:bg-gray-50";

/** Tallas de todos los catálogos de tallas activos, agrupadas por catálogo */
export function SizeSelect({ value, onChange, disabled, className }: {
  value: string | null | undefined; onChange: (size: string | null) => void; disabled?: boolean; className?: string;
}) {
  const { byType, ensureLoaded, status } = useCatalogs();
  useEnsureLoaded(ensureLoaded);
  const catalogs = byType("sizes");
  const known = catalogs.some((c) => (c.items ?? []).some((i) => i.name === value));
  return (
    <select className={className ?? selectCls} value={value ?? ""} disabled={disabled} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{status === "loading" && catalogs.length === 0 ? "Cargando tallas…" : "Talla"}</option>
      {value && !known && <option value={value}>{value}</option>}
      {catalogs.map((c) => (
        <optgroup key={c.id} label={c.name}>
          {(c.items ?? []).filter((i) => i.isActive).map((i) => <option key={`${c.id}-${i.id}`} value={i.name}>{i.name}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

/** Colores del catálogo de colores; devuelve id, nombre y hex */
export function ColorSelect({ value, onChange, disabled, className }: {
  value: string | null | undefined; onChange: (c: { id: string; name: string; hex: string } | null) => void; disabled?: boolean; className?: string;
}) {
  const { colors, ensureLoaded, status } = useColorsStore();
  useEnsureLoaded(ensureLoaded);
  const sorted = [...colors].sort((a, b) => a.name.localeCompare(b.name, "es"));
  return (
    <select className={className ?? selectCls} value={value ?? ""} disabled={disabled}
      onChange={(e) => { const c = colors.find((x) => x.id === e.target.value); onChange(c ? { id: c.id, name: c.name, hex: c.hex } : null); }}>
      <option value="">{status === "loading" && colors.length === 0 ? "Cargando colores…" : "Color"}</option>
      {sorted.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
}

/** Proveedores activos de los catálogos de proveedores */
export function useSuppliers() {
  const { byType, ensureLoaded } = useCatalogs();
  useEnsureLoaded(ensureLoaded);
  return byType("suppliers").flatMap((c) => (c.items ?? []).filter((i) => i.isActive));
}

export function SupplierSelect({ value, onChange, disabled, placeholder = "Elige proveedor", className }: {
  value: string | null | undefined; onChange: (id: string | null) => void; disabled?: boolean; placeholder?: string; className?: string;
}) {
  const suppliers = useSuppliers();
  return (
    <select className={className ?? selectCls} value={value ?? ""} disabled={disabled} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{placeholder}</option>
      {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  );
}
