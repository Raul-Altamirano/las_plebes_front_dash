// Plantillas del Estudio y lo que cada una toma del inventario.
import { compareSize } from "../planning/VariantPicker";
import { normalize } from "../../types/storefront";
import type { Product, ProductVariant } from "../../types/product";

export type StoryTemplate = "precio" | "nuevo" | "ultimas" | "tallas" | "promo";

/** El id se guarda con cada historia: no cambiarlo */
export const TEMPLATES: { id: StoryTemplate; label: string }[] = [
  { id: "precio", label: "Producto con precio" },
  { id: "promo", label: "Promo o cupón" },
  { id: "nuevo", label: "Nuevo ingreso" },
  { id: "ultimas", label: "Últimas piezas" },
  { id: "tallas", label: "Lista de tallas" },
];
/** Se ven en el carrusel, apagadas */
export const SOON: { id: string; label: string }[] = [];
export const templateLabel = (id: string) => TEMPLATES.find((t) => t.id === id)?.label ?? id;
export const asTemplate = (id: string | null | undefined): StoryTemplate => TEMPLATES.find((t) => t.id === id)?.id ?? "precio";

/** Plantillas con tallas impresas: la imagen se queda con las de ese día */
export const hasSizes = (id: string | null) => id === "nuevo" || id === "ultimas" || id === "tallas";

export const NEW_TAGS = ["Nuevo ingreso", "Recién llegado", "Nuevo color"];

const MAX_SIZES = 6;

/**
 * Tallas para imprimir, máximo 6. Si hay más, junta las seguidas: "25 al 30".
 * "Seguidas" es según las tallas del producto (`all`): si falta una en medio, el rango se parte y no la promete.
 */
export function shortSizes(shown: string[], all: string[]): string[] {
  if (shown.length <= MAX_SIZES) return shown;
  const isNumber = (s: string) => /^\d+(\.\d+)?$/.test(s);
  const runs: string[][] = [];
  for (const size of all.filter((s) => shown.includes(s))) {
    const run = runs[runs.length - 1];
    const last = run?.[run.length - 1];
    if (last && isNumber(last) && isNumber(size) && all.indexOf(size) === all.indexOf(last) + 1) run.push(size);
    else runs.push([size]);
  }
  const join = (min: number) => runs.flatMap((r) => (r.length >= min ? [`${r[0]} al ${r[r.length - 1]}`] : r));
  const wide = join(3);
  const list = wide.length <= MAX_SIZES ? wide : join(2);
  return list.length <= MAX_SIZES ? list : [...list.slice(0, MAX_SIZES - 1), "y más"];
}

export const pairs = (n: number) => `${n} ${n === 1 ? "par" : "pares"}`;
const inStock = (v: { stock?: number }) => Math.max(0, Number(v.stock) || 0);

/** Pares en existencia de todo el producto */
export const totalStock = (p: Product) =>
  p.variants?.length ? p.variants.reduce((s, v) => s + inStock(v), 0) : inStock(p);

/** Lo que tiene talla se cuenta en pares; lo demás (cintos, bolsas), en piezas */
export const stockLabel = (p: Product) => {
  const n = totalStock(p);
  return p.variants?.some((v) => v.size?.trim()) ? pairs(n) : `${n} ${n === 1 ? "pieza" : "piezas"}`;
};

export interface PhotoStock {
  /** Color de la foto. null = la foto no dice de qué color es */
  color: string | null;
  /** La foto no dice el color y el producto tiene varios: se juntan todos */
  mixed: boolean;
  /** Todas las tallas dadas de alta, ordenadas; las agotadas van con stock 0 */
  sizes: { size: string; stock: number }[];
  total: number;
}

/** Existencia del color que sale en la foto */
export function stockOfPhoto(p: Product, url: string | null): PhotoStock {
  const all = p.variants ?? [];
  const group = p.colorGroups?.find((g) => g.images?.some((i) => i.url === url)) ?? null;
  const sameColor = (v: ProductVariant) =>
    v.colorId && group!.colorId ? v.colorId === group!.colorId : normalize(v.color ?? "") === normalize(group!.colorName ?? "");
  const own = all.filter((v) => v.images?.some((i) => i.url === url));
  const variants = group ? all.filter(sameColor) : own.length ? own : all;
  const colors = new Set(variants.map((v) => v.colorId || normalize(v.color ?? "")));

  const bySize = new Map<string, number>();
  for (const v of variants) {
    const size = v.size?.trim();
    if (size) bySize.set(size, (bySize.get(size) ?? 0) + inStock(v));
  }
  return {
    color: group?.colorName || (colors.size === 1 ? variants[0]?.color || null : null),
    mixed: !group && colors.size > 1,
    sizes: [...bySize].map(([size, stock]) => ({ size, stock })).sort((a, b) => compareSize(a.size, b.size)),
    total: all.length ? variants.reduce((s, v) => s + inStock(v), 0) : inStock(p),
  };
}
