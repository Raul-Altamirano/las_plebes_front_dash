// Home de la tienda: lo que se arma aquí es lo que ven las clientas al publicar.
import type { Product } from "./product";

export type Layout = 1 | 3 | 4 | 5;
export type Fit = "cover" | "contain";
export type SlotLink =
  | { type: "none" }
  | { type: "collection" }
  | { type: "gender"; gender: "hombre" | "mujer" }
  | { type: "category"; categoryId: string }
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
/** Una colección: nombre, foto (puede faltar en el borrador) y a dónde lleva */
export interface CollectionItem {
  id: string; name: string; imageUrl: string | null; link: SlotLink;
  source?: "upload" | "product"; productId?: string; alt?: string; posX?: number; posY?: number;
}
export type SectionKey = "calidad" | "whatsapp" | "historia";

interface BlockBase { id: string; enabled: boolean }
export interface HeroBlock extends BlockBase { type: "hero"; slots: Slot[] }
/** Un espacio para banner. Qué banner sale ahí se decide en la pestaña Banners. */
export interface BannerBlock extends BlockBase { type: "banner"; name: string }
export interface CollectionsBlock extends BlockBase { type: "collections"; title: string; items: CollectionItem[] }
export interface ProductsBlock extends BlockBase { type: "products"; title: string; items: ProductItem[] }
export interface SectionBlock extends BlockBase { type: "section"; key: SectionKey }
export type Block = HeroBlock | BannerBlock | CollectionsBlock | ProductsBlock | SectionBlock;

export interface StorefrontHome {
  blocks: Block[];
  revision: number;
  draftUpdatedAt: string | null;
  publishedAt: string | null;
  hasChanges: boolean;
}

export interface BannerContent { name: string; layout: Layout; title: string; slots: (Slot | null)[]; startsAt: string | null; endsAt: string | null }
/**
 * live: lo ven las clientas · waiting: activo, pero otro con fechas lo tapa por ahora ·
 * scheduled / expired: por sus fechas · off: apagado · noSpace: activo, pero su espacio no está publicado
 */
export type BannerState = "live" | "waiting" | "scheduled" | "expired" | "off" | "noSpace";
export interface Banner extends BannerContent { id: string; active: boolean; spaceId: string | null; state: BannerState; rev: number; createdAt: string; updatedAt: string }
export interface BannerSpace { id: string; name: string; published: boolean; visible: boolean }
/** Banner abierto en el editor. Sin `id` = nuevo. */
export type BannerDraft = BannerContent & { id?: string; rev?: number; active?: boolean };

export const MAX_HERO = 12;
export const MAX_ITEMS = 12;
export const MAX_BLOCKS = 20;
export const MIN_COLLECTIONS = 2;
export const MAX_COLLECTIONS = 6;

/** Medidas sugeridas. `ratio` es ancho/alto del recuadro en la tienda. */
export const FRAMES = {
  wide:   { ratio: 12 / 5, width: 2400, height: 1000 }, // 1 foto en compu
  tall:   { ratio: 4 / 5,  width: 1080, height: 1350 }, // celular y formatos de 3, 4 y 5
  diamond:{ ratio: 1,      width: 1080, height: 1080 }, // colección: se ve recortada en rombo
  square: { ratio: 1,      width: 1080, height: 1080 }, // tarjeta de producto
} as const;
export type Frame = keyof typeof FRAMES;
/** Rombo de Colecciones sobre la foto cuadrada (en %): la tienda gira el marco 45° y amplía la foto 1.5 veces */
export const DIAMOND = ["50 2.9", "97.1 50", "50 97.1", "2.9 50"];
export const frameLabel = (f: Frame) => `${FRAMES[f].width} × ${FRAMES[f].height}`;

export const LAYOUTS: { value: Layout; label: string; help: string }[] = [
  { value: 1, label: "1 foto",  help: "Promo grande, a todo lo ancho" },
  { value: 3, label: "3 fotos", help: "Tres a la vista" },
  { value: 4, label: "4 fotos", help: "Cuatro a la vista" },
  { value: 5, label: "5 fotos", help: "1 grande y 4 chicas" },
];

export const SECTION_LABEL: Record<SectionKey, string> = {
  calidad: "Hechas para durar",
  whatsapp: "Ayuda por WhatsApp",
  historia: "Nuestra historia",
};

export const BANNER_STATE: Record<BannerState, { label: string; tone: string }> = {
  live:      { label: "En la tienda", tone: "bg-emerald-100 text-emerald-800" },
  waiting:   { label: "En espera",    tone: "bg-sky-100 text-sky-800" },
  scheduled: { label: "Programado",   tone: "bg-sky-100 text-sky-800" },
  noSpace:   { label: "Falta publicar el home", tone: "bg-amber-100 text-amber-800" },
  expired:   { label: "Vencido",      tone: "bg-gray-100 text-gray-600" },
  off:       { label: "Apagado",      tone: "bg-gray-100 text-gray-600" },
};

export const emptyBanner = (): BannerDraft => ({ name: "", layout: 1, title: "", slots: [null], startsAt: null, endsAt: null });
export const isDated = (b: { startsAt: string | null; endsAt: string | null }) => !!(b.startsAt || b.endsAt);
const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
/** "Del 20 dic 2026 al 6 ene 2027", o vacío si no tiene fechas */
export function bannerDates(b: { startsAt: string | null; endsAt: string | null }) {
  if (b.startsAt && b.endsAt) return `Del ${shortDay(b.startsAt)} al ${shortDay(b.endsAt)}`;
  if (b.startsAt) return `Desde el ${shortDay(b.startsAt)}`;
  return b.endsAt ? `Hasta el ${shortDay(b.endsAt)}` : "";
}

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
