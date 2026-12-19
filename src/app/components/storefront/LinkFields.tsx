// A dónde lleva una foto al tocarla: se usa en banners, carrusel y colecciones.
import { useProducts } from "../../store/ProductsContext";
import { useCategories } from "../../store/CategoryContext";
import { useEnsureLoaded } from "../../hooks/useEnsureLoaded";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { selectCls } from "../planning/CatalogPickers";
import type { Category } from "../../types/category";
import type { SlotLink } from "../../types/storefront";

const badUrl = (url: string) => !/^\/(?![/\\])/.test(url) && !/^https:\/\/[^\s]+\.[^\s]+/.test(url);

/** Lo que le falta al enlace, o null si está bien */
export function linkProblem(link: SlotLink): string | null {
  if (link.type === "product" && !link.productId) return "Escoge a qué producto lleva.";
  if (link.type === "category" && !link.categoryId) return "Escoge a qué categoría lleva.";
  if (link.type === "url" && badUrl(link.url.trim())) return "El enlace debe empezar con https:// o con / si es de tu tienda.";
  return null;
}
export const tidyLink = (link: SlotLink): SlotLink => (link.type === "url" ? { type: "url", url: link.url.trim() } : link);

/** Categorías activas en orden de árbol: cada una debajo de su departamento */
export function useCategoryOptions(keep?: string) {
  const { categories, status, ensureLoaded } = useCategories();
  useEnsureLoaded(ensureLoaded);
  const options: Category[] = categories
    .filter((c) => !c.deletedAt && (c.status === "ACTIVE" || c.id === keep))
    .sort((a, b) => a.path.localeCompare(b.path, "es"));
  return { options, status };
}

export function LinkFields({ id, link, onChange, productId, allowNone = true, onNamed }: {
  id: string; link: SlotLink; onChange: (l: SlotLink) => void;
  /** Producto de la foto, para proponerlo */
  productId?: string; allowNone?: boolean;
  /** Nombre del destino escogido (Mujer, Botas…), para proponerlo como título */
  onNamed?: (name: string, l: SlotLink) => void;
}) {
  const { products, ensureLoaded } = useProducts();
  useEnsureLoaded(ensureLoaded);
  const cats = useCategoryOptions(link.type === "category" ? link.categoryId : undefined);
  const active = products.filter((p) => p.status === "ACTIVE" || (link.type === "product" && link.productId === p.id)).sort((a, b) => a.name.localeCompare(b.name, "es"));

  const set = (l: SlotLink, name?: string) => (name && onNamed ? onNamed(name, l) : onChange(l));
  const kind = link.type === "gender" ? link.gender : link.type;
  const setKind = (k: string) => {
    if (k === "mujer" || k === "hombre") return set({ type: "gender", gender: k }, k === "mujer" ? "Mujer" : "Hombre");
    if (k === "product") return set({ type: "product", productId: productId ?? "" });
    if (k === "category") return set({ type: "category", categoryId: "" });
    if (k === "url") return set({ type: "url", url: "" });
    set({ type: k === "collection" ? "collection" : "none" });
  };

  return (
    <>
      <div className="space-y-1 min-w-0">
        <Label htmlFor={`${id}-link`}>Al tocarla lleva a</Label>
        <select id={`${id}-link`} className={selectCls} value={kind} onChange={(e) => setKind(e.target.value)}>
          {(allowNone || kind === "none") && <option value="none">Ningún lado</option>}
          <option value="collection">Toda la colección</option>
          <option value="mujer">Mujer</option>
          <option value="hombre">Hombre</option>
          <option value="category">Una categoría</option>
          <option value="product">Un producto</option>
          <option value="url">Otro enlace</option>
        </select>
      </div>
      {link.type === "category" && (
        <div className="space-y-1 min-w-0">
          <Label htmlFor={`${id}-category`}>Categoría</Label>
          <select id={`${id}-category`} className={selectCls} value={link.categoryId} onChange={(e) => set({ type: "category", categoryId: e.target.value }, cats.options.find((c) => c.id === e.target.value)?.name)}>
            <option value="">{cats.status === "error" ? "No se pudieron cargar" : cats.options.length ? "Escoge una categoría" : "Cargando…"}</option>
            {cats.options.map((c) => <option key={c.id} value={c.id}>{"\u00a0\u00a0\u00a0".repeat(c.level)}{c.name}{c.status !== "ACTIVE" ? " (apagada)" : ""}</option>)}
          </select>
        </div>
      )}
      {link.type === "product" && (
        <div className="space-y-1 min-w-0">
          <Label htmlFor={`${id}-product`}>Producto</Label>
          <select id={`${id}-product`} className={selectCls} value={link.productId} onChange={(e) => set({ type: "product", productId: e.target.value })}>
            <option value="">Escoge un producto</option>
            {active.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      )}
      {link.type === "url" && (
        <div className="space-y-1 min-w-0">
          <Label htmlFor={`${id}-url`}>Enlace</Label>
          <Input id={`${id}-url`} value={link.url} placeholder="https://… o /coleccion" onChange={(e) => set({ type: "url", url: e.target.value })} />
        </div>
      )}
    </>
  );
}
