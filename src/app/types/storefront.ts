// Home de la tienda: lo que se arma aquí es lo que ven las clientas al publicar.
import type { Product } from "./product";

export type Layout = 1 | 3 | 4 | 5;
export type Fit = "cover" | "contain";
export type SlotLink =
  | { type: "none" }
  | { type: "collection" }
  | { type: "product"; productId: string }
  | { type: "url"; url: string };

/** Una foto dentro de un formato. `posX`/`posY` (0–100): qué parte se ve cuando se recorta. */
export interface Slot {
  source: "upload" | "product";
  productId?: string;
  imageUrl: string;
  /** Solo en el formato de 1 foto: la versión para celular */
  mobileImageUrl?: string;
  mobilePosX?: number;
  mobilePosY?: number;
  alt: string;
  fit: Fit;
  posX: number;
  posY: number;
  link: SlotLink;
}

export interface ProductItem { productId: string; imageUrl: string | null; fit: Fit; posX: number; posY: number }
export type SectionKey = "colecciones" | "calidad" | "whatsapp" | "historia";

interface BlockBase { id: string; enabled: boolean }
export interface HeroBlock extends BlockBase { type: "hero"; slots: Slot[] }
export interface BannerBlock extends BlockBase { type: "banner"; layout: Layout; title: string; slots: (Slot | null)[]; startsAt: string | null; endsAt: string | null }
export interface ProductsBlock extends BlockBase { type: "products"; title: string; items: ProductItem[] }
export interface SectionBlock extends BlockBase { type: "section"; key: SectionKey }
export type Block = HeroBlock | BannerBlock | ProductsBlock | SectionBlock;

export interface StorefrontHome {
  blocks: Block[];
  revision: number;
  draftUpdatedAt: string | null;
  publishedAt: string | null;
  hasChanges: boolean;
}

export interface SavedBanner { id: string; name: string; layout: Layout; title: string; slots: (Slot | null)[]; createdAt: string }

export const MAX_HERO = 12;
export const MAX_ITEMS = 12;
export const MAX_BLOCKS = 20;

/** Medidas sugeridas. `ratio` es ancho/alto del recuadro en la tienda. */
export const FRAMES = {
  wide:   { ratio: 12 / 5, width: 2400, height: 1000 }, // 1 foto en compu
  tall:   { ratio: 4 / 5,  width: 1080, height: 1350 }, // celular y formatos de 3, 4 y 5
  square: { ratio: 1,      width: 1080, height: 1080 }, // tarjeta de producto
} as const;
export type Frame = keyof typeof FRAMES;
export const frameLabel = (f: Frame) => `${FRAMES[f].width} × ${FRAMES[f].height}`;

export const LAYOUTS: { value: Layout; label: string; help: string }[] = [
  { value: 1, label: "1 foto",  help: "Promo grande, a todo lo ancho" },
  { value: 3, label: "3 fotos", help: "Tres a la vista" },
  { value: 4, label: "4 fotos", help: "Cuatro a la vista" },
  { value: 5, label: "5 fotos", help: "1 grande y 4 chicas" },
];

export const SECTION_LABEL: Record<SectionKey, string> = {
  colecciones: "Colecciones",
  calidad: "Hechas para durar",
  whatsapp: "Ayuda por WhatsApp",
  historia: "Nuestra historia",
};

export const newId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

/** Todas las fotos del producto, empezando por la que usa la tienda */
export function productPhotos(p: Product): { url: string; color?: string }[] {
  const fromColors = (p.colorGroups ?? []).flatMap((g) => (g.images ?? []).map((i) => ({ url: i.url, color: g.colorName })));
  const all = fromColors.length
    ? fromColors
    : [...(p.images ?? []), ...(p.variants ?? []).flatMap((v) => v.images ?? [])].map((i) => ({ url: i.url }));
  const seen = new Set<string>();
  return all.filter((i) => i.url && !seen.has(i.url) && !!seen.add(i.url));
}

/** Mismo precio que muestran las tarjetas de la tienda */
export function storePrice(p: Product): number {
  const first = p.variants?.[0]?.price;
  if (typeof first === "number") return first;
  if (typeof p.price === "number") return p.price;
  return p.variants?.map((v) => v.price).find((x): x is number => typeof x === "number") ?? 0;
}

export const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
