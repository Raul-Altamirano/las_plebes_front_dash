// Catálogos de la tienda: colores (pantalla de siempre), tallas, proveedores y características.
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Palette, Ruler, Truck, Tag, Plus } from "lucide-react";
import { useCatalogs } from "../store/CatalogsContext";
import { useColors } from "../store/ColorsContext";
import { useCategories } from "../store/CategoryContext";
import { useAuth } from "../store/AuthContext";
import { useToast } from "../store/ToastContext";
import { useEnsureLoaded } from "../hooks/useEnsureLoaded";
import { RefreshButton } from "../components/RefreshButton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { CATALOG_TYPE_LABEL, type CatalogType } from "../types/catalog";

const TYPE_ICON: Record<CatalogType, typeof Ruler> = { sizes: Ruler, suppliers: Truck, attribute: Tag };
const TYPE_HELP: Record<CatalogType, string> = {
  sizes: "Lista de tallas para las variantes (ej. Chamarras: CH, M, G). Cada talla lleva su código para el SKU.",
  suppliers: "Quién te surte: contacto, teléfono, correo y qué te surte.",
  attribute: "Dato extra del producto con su lista de valores (ej. Material: Piel, Gamuza).",
};

export default function CatalogsPage() {
  const navigate = useNavigate();
  const { catalogs, status, error, lastFetch, refresh, ensureLoaded, createCatalog } = useCatalogs();
  const { colors, ensureLoaded: ensureColors } = useColors();
  const { categories, ensureLoaded: ensureCategories } = useCategories();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  useEnsureLoaded(ensureLoaded, ensureColors, ensureCategories);

  const canManage = hasPermission("catalog:manage");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<CatalogType>("attribute");
  const [appliesTo, setAppliesTo] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const categoryOptions = categories
    .filter((c) => !c.deletedAt)
    .sort((a, b) => (a.path || a.name).localeCompare(b.path || b.name));

  const openNew = () => { setName(""); setType("attribute"); setAppliesTo([]); setFormError(null); setOpen(true); };

  const handleCreate = async () => {
    if (!name.trim()) { setFormError("Escribe un nombre"); return; }
    setSaving(true); setFormError(null);
    try {
      const created = await createCatalog({ name: name.trim(), type, appliesTo: type === "attribute" ? appliesTo : [] });
      showToast("success", `Catálogo "${created.name}" creado`);
      setOpen(false);
      navigate(`/catalogs/${created.id}`);
    } catch (e: any) {
      setFormError(e?.message ?? "No se pudo crear el catálogo");
    } finally {
      setSaving(false);
    }
  };

  const groups: { type: CatalogType; title: string }[] = [
    { type: "sizes", title: "Tallas" },
    { type: "suppliers", title: "Proveedores" },
    { type: "attribute", title: "Características" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Colores, tallas y más</h1>
          <p className="text-sm text-gray-500">Listas que usan tus productos y la planeación: colores, tallas, proveedores y características.</p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton status={status} lastFetch={lastFetch} onRefresh={refresh} />
          {canManage && (
            <Button onClick={openNew}><Plus className="w-4 h-4 mr-1" />Nuevo catálogo</Button>
          )}
        </div>
      </div>

      {status === "error" && (
        <div className="flex items-center gap-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
          {error ?? "No se pudieron cargar los catálogos."}
          <button type="button" onClick={() => void refresh()} className="underline font-medium">Reintentar</button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <Link to="/colors" className="block bg-white border border-gray-200 rounded-lg p-4 hover:border-gray-400 transition-colors">
          <div className="flex items-center gap-2 text-gray-900 font-medium"><Palette className="w-4 h-4" />Colores</div>
          <p className="text-xs text-gray-500 mt-1">{colors.length} colores · van en el SKU de cada variante</p>
        </Link>
      </div>

      {status === "loading" && catalogs.length === 0 && <p className="text-sm text-gray-500">Cargando catálogos…</p>}

      {groups.map(({ type: t, title }) => {
        const list = catalogs.filter((c) => c.type === t);
        if (list.length === 0 && status !== "success") return null;
        const Icon = TYPE_ICON[t];
        return (
          <section key={t} className="space-y-2">
            <h2 className="text-sm font-semibold text-gray-700">{title}</h2>
            {list.length === 0 ? (
              <p className="text-sm text-gray-400">Todavía no hay catálogos de {title.toLowerCase()}.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {list.map((c) => (
                  <Link key={c.id} to={`/catalogs/${c.id}`}
                    className={`block bg-white border rounded-lg p-4 hover:border-gray-400 transition-colors ${c.isActive ? "border-gray-200" : "border-dashed border-gray-300 opacity-60"}`}>
                    <div className="flex items-center gap-2 text-gray-900 font-medium"><Icon className="w-4 h-4" />{c.name}</div>
                    <p className="text-xs text-gray-500 mt-1">
                      {c.itemCount} {c.itemCount === 1 ? "valor" : "valores"}
                      {!c.isActive && " · desactivado"}
                      {c.type === "attribute" && c.appliesTo.length > 0 && ` · solo en ${c.appliesTo.length} categoría(s)`}
                    </p>
                    {c.items && c.items.length > 0 && (
                      <p className="text-xs text-gray-400 mt-1 truncate">{c.items.slice(0, 8).map((i) => i.name).join(", ")}{c.items.length > 8 ? "…" : ""}</p>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </section>
        );
      })}

      <Dialog open={open} onOpenChange={(o) => { if (!saving) setOpen(o); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo catálogo</DialogTitle>
            <DialogDescription>Después le agregas sus valores.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1">
              <Label htmlFor="catalog-name">Nombre</Label>
              <Input id="catalog-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Material calzado" disabled={saving} />
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              {(Object.keys(CATALOG_TYPE_LABEL) as CatalogType[]).map((t) => (
                <label key={t} className="flex items-start gap-2 text-sm cursor-pointer">
                  <input type="radio" name="catalog-type" checked={type === t} onChange={() => setType(t)} className="mt-1" disabled={saving} />
                  <span><span className="font-medium">{CATALOG_TYPE_LABEL[t]}</span><span className="block text-xs text-gray-500">{TYPE_HELP[t]}</span></span>
                </label>
              ))}
            </div>
            {type === "attribute" && categoryOptions.length > 0 && (
              <div className="space-y-1">
                <Label>¿En qué categorías aparece? <span className="text-gray-400 font-normal">(ninguna = en todas; una categoría incluye sus subcategorías)</span></Label>
                <div className="max-h-40 overflow-auto border border-gray-200 rounded p-2 space-y-1">
                  {categoryOptions.map((cat) => (
                    <label key={cat.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={appliesTo.includes(cat.id)} disabled={saving}
                        onChange={(e) => setAppliesTo((prev) => e.target.checked ? [...prev, cat.id] : prev.filter((x) => x !== cat.id))} />
                      <span style={{ paddingLeft: `${(cat.level ?? 0) * 12}px` }}>{cat.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            {formError && <p className="text-sm text-red-600">{formError}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={saving}>{saving ? "Creando…" : "Crear"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
