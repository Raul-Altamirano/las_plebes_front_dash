// Proveedor y características del producto (de los catálogos).
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { X } from "lucide-react";
import { useCatalogs } from "../store/CatalogsContext";
import { useCategories } from "../store/CategoryContext";
import { useAuth } from "../store/AuthContext";
import { checkCatalogValue, type ProductAttribute } from "../types/catalog";

interface Props {
  categoryId?: string | null;
  supplierId?: string | null;
  attributes?: ProductAttribute[];
  disabled?: boolean;
  onChange: (patch: { supplierId?: string | null; attributes?: ProductAttribute[] }) => void;
}

const selectCls = "w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white";

export function ProductCatalogFields({ categoryId, supplierId, attributes = [], disabled, onChange }: Props) {
  const { byType, getById, createItem, status, refresh } = useCatalogs();
  const { categories } = useCategories();
  const { hasPermission } = useAuth();
  const canManage = hasPermission("catalog:manage");

  // Categoría del producto y sus padres (un catálogo de "Botas" aplica también a sus subcategorías)
  const categoryIds = useMemo(() => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return undefined;
    return categories.filter((c) => c.id === cat.id || (c.path && cat.path?.startsWith(`${c.path}/`))).map((c) => c.id);
  }, [categories, categoryId]);

  const supplierCatalogs = byType("suppliers");
  const attributeCatalogs = byType("attribute", categoryIds);
  const usedCatalogIds = new Set(attributes.map((a) => a.catalogId));
  const available = attributeCatalogs.filter((c) => !usedCatalogIds.has(c.id));

  const [adding, setAdding] = useState<string | null>(null); // catalogId con "nuevo valor" abierto
  const [newValue, setNewValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const setAttr = (catalogId: string, itemId: string) => {
    const cat = getById(catalogId);
    const item = cat?.items?.find((i) => i.id === itemId);
    onChange({ attributes: attributes.map((a) => a.catalogId === catalogId ? { catalogId, itemId, name: cat?.name, value: item?.name } : a) });
  };

  const addRow = (catalogId: string) => {
    if (!catalogId) return;
    const cat = getById(catalogId);
    const first = cat?.items?.[0];
    onChange({ attributes: [...attributes, { catalogId, itemId: first?.id ?? "", name: cat?.name, value: first?.name }] });
  };

  const removeRow = (catalogId: string) => onChange({ attributes: attributes.filter((a) => a.catalogId !== catalogId) });

  const createValue = async (catalogId: string) => {
    const cat = getById(catalogId);
    const check = checkCatalogValue(newValue, cat?.items ?? []);
    if (!newValue.trim() || check.duplicate) return;
    setSaving(true); setErr(null);
    try {
      const item = await createItem(catalogId, { name: newValue.trim() });
      onChange({ attributes: attributes.map((a) => a.catalogId === catalogId ? { catalogId, itemId: item.id, name: cat?.name, value: item.name } : a) });
      setAdding(null); setNewValue("");
    } catch (e: any) {
      setErr(e?.message ?? "No se pudo agregar el valor");
    } finally {
      setSaving(false);
    }
  };

  if (status === "error") {
    return (
      <div className="flex items-center gap-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
        No se pudieron cargar los catálogos (proveedor y características).
        <button type="button" onClick={() => void refresh()} className="underline font-medium">Reintentar</button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Proveedor */}
      <div>
        <label htmlFor="field-supplierId" className="block text-sm font-medium text-gray-700 mb-1">Proveedor</label>
        {supplierCatalogs.length === 0 ? (
          <p className="text-xs text-gray-500">
            {status === "success" ? <>No hay catálogo de proveedores. {canManage && <Link to="/catalogs" className="text-blue-600 underline">Créalo en Catálogos</Link>}</> : "Cargando…"}
          </p>
        ) : (
          <select id="field-supplierId" className={selectCls} value={supplierId ?? ""} disabled={disabled}
            onChange={(e) => onChange({ supplierId: e.target.value || null })}>
            <option value="">— Sin proveedor —</option>
            {supplierCatalogs.map((c) => (
              <optgroup key={c.id} label={c.name}>
                {(c.items ?? []).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </optgroup>
            ))}
          </select>
        )}
      </div>

      {/* Características */}
      <div>
        <p className="text-sm font-medium text-gray-700 mb-1">Características</p>
        {attributes.length === 0 && <p className="text-xs text-gray-400 mb-2">Sin características.</p>}
        <div className="space-y-2">
          {attributes.map((a) => {
            const cat = getById(a.catalogId);
            const items = cat?.items ?? [];
            const check = adding === a.catalogId ? checkCatalogValue(newValue, items) : null;
            return (
              <div key={a.catalogId} className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="w-40 shrink-0 text-sm text-gray-600 truncate" title={cat?.name ?? a.name}>{cat?.name ?? a.name}</span>
                  <select className={selectCls} value={a.itemId} disabled={disabled}
                    onChange={(e) => e.target.value === "__new__" ? (setAdding(a.catalogId), setNewValue(""), setErr(null)) : setAttr(a.catalogId, e.target.value)}>
                    {!a.itemId && <option value="">— Elige —</option>}
                    {/* Valor guardado que ya no está activo: se sigue mostrando */}
                    {a.itemId && !items.some((i) => i.id === a.itemId) && <option value={a.itemId}>{a.value ?? "(valor desactivado)"}</option>}
                    {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    {canManage && <option value="__new__">＋ Nuevo valor…</option>}
                  </select>
                  <button type="button" onClick={() => removeRow(a.catalogId)} disabled={disabled} className="text-gray-400 hover:text-red-600" title="Quitar">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {adding === a.catalogId && (
                  <div className="ml-40 pl-2 space-y-1">
                    <div className="flex gap-2">
                      <input className={selectCls} value={newValue} autoFocus disabled={saving} placeholder={`Nuevo valor en ${cat?.name ?? ""}`}
                        onChange={(e) => setNewValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void createValue(a.catalogId); } }} />
                      <button type="button" className="text-sm px-3 rounded bg-gray-900 text-white disabled:opacity-50"
                        disabled={saving || !newValue.trim() || !!check?.duplicate} onClick={() => void createValue(a.catalogId)}>Agregar</button>
                      <button type="button" className="text-sm px-2 text-gray-500" onClick={() => setAdding(null)}>Cancelar</button>
                    </div>
                    {check?.duplicate && <p className="text-xs text-red-600">"{check.duplicate.name}" ya existe: elígelo de la lista.</p>}
                    {!check?.duplicate && (check?.similar.length ?? 0) > 0 && <p className="text-xs text-amber-700">Ya existe algo parecido: {check!.similar.join(", ")}.</p>}
                    {err && <p className="text-xs text-red-600">{err}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {available.length > 0 && (
          <select className={`${selectCls} mt-2 text-gray-500`} value="" disabled={disabled} onChange={(e) => addRow(e.target.value)}>
            <option value="">＋ Agregar característica…</option>
            {available.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {status === "success" && attributeCatalogs.length === 0 && (
          <p className="text-xs text-gray-500 mt-1">
            No hay catálogos de características{categoryId ? " para esta categoría" : ""}. {canManage && <Link to="/catalogs" className="text-blue-600 underline">Crea uno en Catálogos</Link>}
          </p>
        )}
      </div>
    </div>
  );
}
