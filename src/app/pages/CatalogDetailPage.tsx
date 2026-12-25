// Detalle de un catálogo: sus valores (agregar, editar, activar/desactivar, ordenar).
import { getSkuPrefix } from "../../api/store";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowDown, ArrowUp, ChevronLeft, Pencil } from "lucide-react";
import { useCatalogs } from "../store/CatalogsContext";
import { useCategories } from "../store/CategoryContext";
import { useAuth } from "../store/AuthContext";
import { useToast } from "../store/ToastContext";
import { useEnsureLoaded } from "../hooks/useEnsureLoaded";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { CATALOG_TYPE_LABEL, checkCatalogValue, type CatalogItem, type SupplierData } from "../types/catalog";

const EMPTY_SUPPLIER: SupplierData = { contactName: "", phone: "", email: "", supplies: "", notes: "" };

interface ItemFormProps {
  type: "sizes" | "suppliers" | "attribute";
  items: CatalogItem[];
  initial?: CatalogItem | null;
  saving: boolean;
  onSave: (body: { name: string; code?: string; data?: SupplierData }) => void;
  onCancel?: () => void;
}

function ItemForm({ type, items, initial, saving, onSave, onCancel }: ItemFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [code, setCode] = useState(initial?.code ?? "");
  const [data, setData] = useState<SupplierData>({ ...EMPTY_SUPPLIER, ...(initial?.data ?? {}) });

  const others = useMemo(() => items.filter((i) => i.id !== initial?.id), [items, initial]);
  const check = useMemo(() => checkCatalogValue(name, others), [name, others]);
  const needsCode = type === "sizes" && name.trim() !== "" && !/\d/.test(name);
  const codeTaken = type === "sizes" && code && others.find((i) => i.code === code);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || check.duplicate || codeTaken) return;
    if (needsCode && !/^\d{2,4}$/.test(code)) return;
    onSave({
      name: name.trim(),
      ...(type === "sizes" && code ? { code } : {}),
      ...(type === "suppliers" ? { data } : {}),
    });
    if (!initial) { setName(""); setCode(""); setData(EMPTY_SUPPLIER); }
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex-1 min-w-[180px]">
          <Input value={name} onChange={(e) => setName(e.target.value)} disabled={saving}
            placeholder={type === "sizes" ? "Talla (ej. 25.5 o M)" : type === "suppliers" ? "Nombre del proveedor" : "Valor (ej. Piel)"} />
        </div>
        {type === "sizes" && (
          <div className="w-32">
            <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))} disabled={saving}
              placeholder={needsCode ? "Código (01)" : "Código (auto)"} title="Código de la talla en el SKU" />
          </div>
        )}
        <Button type="submit" disabled={saving || !name.trim() || !!check.duplicate || !!codeTaken || (needsCode && !/^\d{2,4}$/.test(code))}>
          {initial ? "Guardar" : "Agregar"}
        </Button>
        {onCancel && <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancelar</Button>}
      </div>
      {type === "suppliers" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Input value={data.contactName ?? ""} onChange={(e) => setData({ ...data, contactName: e.target.value })} placeholder="Contacto" disabled={saving} />
          <Input value={data.phone ?? ""} onChange={(e) => setData({ ...data, phone: e.target.value })} placeholder="Teléfono / WhatsApp" disabled={saving} />
          <Input value={data.email ?? ""} onChange={(e) => setData({ ...data, email: e.target.value })} placeholder="Correo" disabled={saving} />
          <Input value={data.supplies ?? ""} onChange={(e) => setData({ ...data, supplies: e.target.value })} placeholder="Qué surte (ej. botas, cintos)" disabled={saving} />
          <Input className="sm:col-span-2" value={data.notes ?? ""} onChange={(e) => setData({ ...data, notes: e.target.value })} placeholder="Notas" disabled={saving} />
        </div>
      )}
      {check.duplicate && (
        <p className="text-xs text-red-600">
          "{check.duplicate.name}" ya existe en este catálogo{check.duplicate.isActive ? "" : " (desactivado: actívalo abajo)"}.
        </p>
      )}
      {!check.duplicate && check.similar.length > 0 && (
        <p className="text-xs text-amber-700">Ya existe algo parecido: {check.similar.join(", ")}. Puedes guardarlo si es distinto.</p>
      )}
      {needsCode && !/^\d{2,4}$/.test(code) && <p className="text-xs text-amber-700">Esta talla no tiene número: ponle un código de 2 a 4 números para el SKU (ej. CH = 01, M = 02).</p>}
      {codeTaken && <p className="text-xs text-red-600">El código {code} ya lo usa "{(codeTaken as CatalogItem).name}".</p>}
    </form>
  );
}

export default function CatalogDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { getById, ensureLoaded, status, loadAllItems, createItem, updateItem, toggleItem, reorderItems, updateCatalog, toggleCatalog } = useCatalogs();
  const { categories, ensureLoaded: ensureCategories } = useCategories();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  useEnsureLoaded(ensureLoaded, ensureCategories);

  const catalog = id ? getById(id) : undefined;
  const canManage = hasPermission("catalog:manage");
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [itemsStatus, setItemsStatus] = useState<"loading" | "success" | "error">("loading");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");

  const reload = useCallback(async () => {
    if (!id) return;
    try {
      setItems(await loadAllItems(id));
      setItemsStatus("success");
    } catch {
      setItemsStatus("error");
    }
  }, [id, loadAllItems]);

  useEffect(() => { void reload(); }, [reload]);

  const run = async (fn: () => Promise<unknown>, okMsg?: string) => {
    setSaving(true);
    try {
      await fn();
      await reload();
      if (okMsg) showToast("success", okMsg);
      return true;
    } catch (e: any) {
      showToast("error", e?.message ?? "No se pudo guardar");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const move = (index: number, dir: -1 | 1) => {
    const next = [...items];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    setItems(next);
    void run(() => reorderItems(id!, next.map((i) => i.id)));
  };

  if (!catalog) {
    return (
      <div className="space-y-3">
        <Link to="/catalogs" className="text-sm text-blue-600 inline-flex items-center"><ChevronLeft className="w-4 h-4" />Colores, tallas y más</Link>
        <p className="text-sm text-gray-500">{status === "success" ? "Catálogo no encontrado." : "Cargando…"}</p>
      </div>
    );
  }

  const appliesNames = catalog.appliesTo
    .map((cid) => categories.find((c) => c.id === cid)?.name)
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6 max-w-4xl">
      <Link to="/catalogs" className="text-sm text-blue-600 inline-flex items-center"><ChevronLeft className="w-4 h-4" />Colores, tallas y más</Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {renaming ? (
            <form className="flex gap-2" onSubmit={async (e) => {
              e.preventDefault();
              if (await run(() => updateCatalog(catalog.id, { name: newName }), "Nombre actualizado")) setRenaming(false);
            }}>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus disabled={saving} />
              <Button type="submit" disabled={saving || !newName.trim()}>Guardar</Button>
              <Button type="button" variant="outline" onClick={() => setRenaming(false)}>Cancelar</Button>
            </form>
          ) : (
            <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
              {catalog.name}
              {canManage && (
                <button type="button" onClick={() => { setNewName(catalog.name); setRenaming(true); }} title="Cambiar nombre" className="text-gray-400 hover:text-gray-700">
                  <Pencil className="w-4 h-4" />
                </button>
              )}
            </h1>
          )}
          <p className="text-sm text-gray-500">
            {CATALOG_TYPE_LABEL[catalog.type]}
            {catalog.type === "attribute" && ` · ${appliesNames ? `solo en: ${appliesNames}` : "en todas las categorías"}`}
            {!catalog.isActive && " · desactivado"}
          </p>
        </div>
        {canManage && (
          <Button variant="outline" disabled={saving}
            onClick={() => run(() => toggleCatalog(catalog.id), catalog.isActive ? "Catálogo desactivado" : "Catálogo activado")}>
            {catalog.isActive ? "Desactivar catálogo" : "Activar catálogo"}
          </Button>
        )}
      </div>

      {catalog.type === "sizes" && (
        <p className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded px-3 py-2">
          El código de cada talla va en el SKU de las variantes ({getSkuPrefix()}-00001-<b>255</b>-01). Cambiarlo solo afecta las variantes que se creen después.
        </p>
      )}

      {canManage && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <p className="text-sm font-medium text-gray-700 mb-2">Agregar</p>
          <ItemForm type={catalog.type} items={items} saving={saving}
            onSave={(body) => run(() => createItem(catalog.id, body), `"${body.name}" agregado`)} />
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
        {itemsStatus === "loading" && <p className="p-4 text-sm text-gray-500">Cargando valores…</p>}
        {itemsStatus === "error" && (
          <p className="p-4 text-sm text-red-700">No se pudieron cargar los valores. <button className="underline" onClick={() => void reload()}>Reintentar</button></p>
        )}
        {itemsStatus === "success" && items.length === 0 && <p className="p-4 text-sm text-gray-400">Todavía no tiene valores.</p>}
        {items.map((item, index) => (
          <div key={item.id} className={`p-3 ${item.isActive ? "" : "bg-gray-50"}`}>
            {editingId === item.id ? (
              <ItemForm type={catalog.type} items={items} initial={item} saving={saving}
                onCancel={() => setEditingId(null)}
                onSave={async (body) => { if (await run(() => updateItem(catalog.id, item.id, body), "Guardado")) setEditingId(null); }} />
            ) : (
              <div className="flex items-center gap-3">
                {canManage && (
                  <div className="flex flex-col">
                    <button type="button" disabled={saving || index === 0} onClick={() => move(index, -1)} className="text-gray-400 hover:text-gray-700 disabled:opacity-30" title="Subir"><ArrowUp className="w-3 h-3" /></button>
                    <button type="button" disabled={saving || index === items.length - 1} onClick={() => move(index, 1)} className="text-gray-400 hover:text-gray-700 disabled:opacity-30" title="Bajar"><ArrowDown className="w-3 h-3" /></button>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${item.isActive ? "text-gray-900" : "text-gray-400 line-through"}`}>
                    {item.name}
                    {catalog.type === "sizes" && item.code && <span className="ml-2 text-xs font-normal text-gray-500">código {item.code}</span>}
                  </p>
                  {catalog.type === "suppliers" && item.data && (
                    <p className="text-xs text-gray-500 truncate">
                      {[item.data.contactName, item.data.phone, item.data.email, item.data.supplies && `surte: ${item.data.supplies}`].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
                {canManage && (
                  <div className="flex items-center gap-2 text-xs">
                    <button type="button" className="text-blue-600 hover:underline" onClick={() => setEditingId(item.id)} disabled={saving}>Editar</button>
                    <button type="button" className="text-gray-500 hover:underline" disabled={saving}
                      onClick={() => run(() => toggleItem(catalog.id, item.id), item.isActive ? `"${item.name}" desactivado` : `"${item.name}" activado`)}>
                      {item.isActive ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
