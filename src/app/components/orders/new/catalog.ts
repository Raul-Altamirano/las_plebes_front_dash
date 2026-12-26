// Pedido manual: arma los productos como se escogen (foto → color → talla) y busca en ellos.
// Solo funciones puras, sin React.
import type { Product, ProductImage } from "../../../types/product";
import { normalizeCatalogName as norm } from "../../../types/catalog";
import { getCoverImage } from "../../../utils/stockHelpers";

export interface PickOption {
  key: string;
  productId: string;
  variantId?: string;
  sku?: string;
  /** Lo que dice el botón: "26", "iPhone 15"… */
  label: string;
  size?: string;
  color?: string;
  hex?: string;
  image?: string;
  price: number;
  cost?: number;
  stock: number;
  /** Nombre que se guarda en el pedido (sale en el comprobante) */
  fullName: string;
  productName: string;
  /** La opción es una talla (26, M…) y no un modelo ("iPhone 15") */
  isSize: boolean;
}

export interface PickColor {
  key: string;
  name: string | null;
  hex?: string;
  image?: string;
  options: PickOption[];
}

export interface PickProduct {
  id: string;
  name: string;
  sku: string;
  image?: string;
  minPrice: number;
  maxPrice: number;
  stock: number;
  /** "Talla" o, si las opciones no son tallas (ej. "iPhone 15"), "Modelo" */
  optionLabel: string;
  optionNames: string[];
  colors: PickColor[];
  /** Con una sola opción no hay nada que elegir: un toque la agrega */
  single: PickOption | null;
}

const SIZE_RE = /^(\d{1,3}([.,]\d)?|x{0,3}s|ch|xch|m|g|l|x{0,3}g|x{0,3}l|[2-5]xl|eg|unitalla|unica|uni)$/;
export const isSizeName = (s?: string | null) => !!s && SIZE_RE.test(norm(s));

const mainUrl = (imgs?: ProductImage[]) => (imgs?.find((i) => i.isPrimary) ?? imgs?.[0])?.url;
const isNumeric = (s: string) => /^\d+([.,]\d+)?$/.test(s.trim());
const uniq = <T,>(list: T[]) => [...new Set(list)];

export function toPickProduct(p: Product): PickProduct {
  const variants = p.variants ?? [];
  const cover = getCoverImage(p)?.url;
  const sizes = uniq(variants.map((v) => v.size).filter(Boolean)) as string[];
  const sized = sizes.length === 0 || sizes.every(isSizeName);
  const colors = new Map<string, PickColor>();

  variants.forEach((v, i) => {
    const group = p.colorGroups?.find((g) => (v.colorId && g.colorId === v.colorId) || (v.color && norm(g.colorName) === norm(v.color)));
    const color = v.color || group?.colorName || undefined;
    const key = color ? norm(color) : "";
    const hex = v.colorHex || group?.colorHex;
    const image = mainUrl(group?.images) ?? mainUrl(v.images) ?? cover;
    const entry = colors.get(key) ?? { key, name: color ?? null, hex, image, options: [] };
    entry.options.push({
      key: `${p.id}:${v.id ?? v.sku ?? i}`,
      productId: p.id,
      variantId: v.id,
      sku: v.sku,
      label: v.size || "Única",
      size: v.size || undefined,
      color,
      hex,
      image,
      price: v.price ?? p.price ?? 0,
      cost: v.cost ?? p.cost,
      stock: Math.max(0, Number(v.stock) || 0),
      // Igual que antes: con varias opciones, el nombre dice cuál fue
      fullName: variants.length > 1
        ? [p.name, [v.size && (sized ? `T.${v.size}` : v.size), color].filter(Boolean).join(" ")].filter(Boolean).join(" — ")
        : p.name,
      productName: p.name,
      isSize: sized && !!v.size,
    });
    colors.set(key, entry);
  });

  const list = [...colors.values()];
  // Tallas con número: de menor a mayor. Con letra o modelos: en el orden en que se dieron de alta.
  if (sizes.length > 0 && sizes.every(isNumeric)) {
    const n = (o: PickOption) => parseFloat((o.size ?? "0").replace(",", "."));
    list.forEach((c) => c.options.sort((a, b) => n(a) - n(b)));
  }
  const options = list.flatMap((c) => c.options);
  const simple: PickOption = {
    key: p.id, productId: p.id, sku: p.sku, label: "Única", image: cover, price: p.price ?? 0, cost: p.cost,
    stock: Math.max(0, Number(p.stock) || 0), fullName: p.name, productName: p.name, isSize: false,
  };
  const all = options.length ? options : [simple];
  const prices = all.map((o) => o.price);
  return {
    id: p.id,
    name: p.name,
    sku: p.sku ?? "",
    image: cover ?? list.find((c) => c.image)?.image,
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    stock: all.reduce((s, o) => s + o.stock, 0),
    optionLabel: sized ? "Talla" : "Modelo",
    optionNames: uniq(options.map((o) => o.size).filter(Boolean)) as string[],
    colors: list,
    single: all.length === 1 ? all[0] : null,
  };
}

/** Lo que se puede vender a mano: ni archivados ni borradores. Primero lo que tiene existencia. */
export function buildCatalog(products: Product[]): PickProduct[] {
  const list = products.filter((p) => !p.isArchived && p.status !== "DRAFT").map(toPickProduct);
  return [...list.filter((p) => p.stock > 0), ...list.filter((p) => p.stock <= 0)];
}

export interface SearchHit {
  product: PickProduct;
  /** Color que se escribió en la búsqueda, para abrir el producto en él */
  colorKey?: string;
  /** Opciones exactas que se pueden agregar de un toque */
  quick: PickOption[];
  /** Se escribió una opción que sí existe, pero no queda ninguna */
  soldOut: boolean;
}

const wordStarts = (text: string, w: string) => norm(text).split(/[\s/-]+/).some((x) => x.startsWith(w));

/** Busca por nombre, SKU, color y talla (o modelo) juntos: "camaleon 26 negro" */
export function searchCatalog(catalog: PickProduct[], query: string): SearchHit[] {
  const words = norm(query).split(" ").filter(Boolean);
  if (words.length === 0) return catalog.map((product) => ({ product, quick: [], soldOut: false }));

  const hits: SearchHit[] = [];
  for (const product of catalog) {
    const name = norm(product.name);
    const inName = (w: string) => name.includes(w);
    const options = product.colors.flatMap((c) => c.options);
    // SKU completo de una talla (por ejemplo, copiado de una etiqueta)
    const bySku = words.length === 1 ? options.filter((o) => o.sku && norm(o.sku) === words[0]) : [];
    // Un número corto es una talla, no parte del SKU
    const inSku = (w: string) => w.length >= 3 && norm(product.sku).includes(w);
    const inColor = (w: string) => product.colors.some((c) => c.name && w.length >= 3 && wordStarts(c.name, w));
    const inOption = (w: string) => product.optionNames.some((o) => wordStarts(o, w));
    if (bySku.length === 0 && !words.every((w) => inName(w) || inSku(w) || inColor(w) || inOption(w))) continue;

    const colorWords = words.filter(inColor);
    const colors = colorWords.length
      ? product.colors.filter((c) => c.name && colorWords.some((w) => wordStarts(c.name!, w)))
      : product.colors;

    // Palabras de la opción; las que también están en el nombre solo cuentan si ayudan a encontrar una
    const optionWords = words.filter((w) => inOption(w) && !inColor(w));
    const match = (list: string[]) => {
      if (list.length === 0) return [];
      const exact = product.optionNames.filter((o) => norm(o) === list.join(" "));
      return exact.length ? exact : product.optionNames.filter((o) => list.every((w) => wordStarts(o, w)));
    };
    const strict = optionWords.filter((w) => !inName(w) && !inSku(w));
    let names = match(optionWords);
    if (names.length === 0) names = match(strict);
    if (strict.length > 0 && names.length === 0) continue; // "iphone 15 16": ninguna opción cumple las dos

    let quick: PickOption[] = [];
    let soldOut = false;
    if (bySku.length > 0) {
      quick = bySku.filter((o) => o.stock > 0);
      soldOut = quick.length === 0;
    } else if (names.length > 0 && names.length <= 3) {
      const found = colors.flatMap((c) => c.options).filter((o) => o.size && names.includes(o.size));
      quick = found.filter((o) => o.stock > 0).slice(0, 3);
      soldOut = found.length > 0 && quick.length === 0;
    }
    const colorKey = colorWords.length ? colors[0]?.key : bySku[0]?.color ? norm(bySku[0].color) : undefined;
    hits.push({ product, colorKey, quick, soldOut });
  }
  // Primero lo que se puede agregar de un toque
  return [...hits.filter((h) => h.quick.length > 0), ...hits.filter((h) => h.quick.length === 0)];
}

export const money = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);

/** Lo escrito en un campo de dinero → número. Vacío o sin números → null. Acepta "1,600", "1600.50" y "1600,50". */
export function parseMoney(text: string): number | null {
  let t = text.replace(/[^\d.,]/g, "");
  if (/,\d{1,2}$/.test(t) && !t.includes(".")) t = t.replace(/,(\d{1,2})$/, ".$1");
  t = t.replace(/,/g, "");
  if (!/\d/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}
