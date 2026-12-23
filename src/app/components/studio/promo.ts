// Promo del Estudio: qué cupones sirven para el producto y en cuánto queda el precio.
// La regla del cupón es la misma con la que cobra el servidor (funl-sf-management-orders › resolveCoupon):
// si cambia allá, hay que cambiarla aquí, porque el precio va impreso en la historia.
import { appliesToProduct } from "../../utils/promotionHelpers";
import type { Coupon, Promotion } from "../../types/promotion";
import type { Product } from "../../types/product";

const DAY_MS = 24 * 3600_000;
const MX = "America/Mexico_City";
const money2 = (n: number) => Math.round(n * 100) / 100;
const time = (s?: string) => (s ? Date.parse(s) : NaN);

export type DirectMode = "percent" | "amount" | "final";
export interface Offer {
  before: number; after: number;
  /** "15% de descuento" */
  label: string;
  code: string | null;
  /** Cuándo termina (ms); null = sin fecha */
  endsAt: number | null;
}
export interface CouponOption {
  coupon: Coupon;
  /** null = no sirve para este producto; `why` dice por qué */
  offer: Offer | null;
  why: string | null;
  usesLeft: number | null;
}

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });

/** Cupones activos y vigentes, primero los que sirven para comprar un par de este producto */
export function couponOptions(coupons: Coupon[], promotions: Promotion[], product: Product, price: number, now: number): CouponOption[] {
  const open = (x: { startsAt?: string; endsAt?: string }) => !(now < time(x.startsAt)) && !(now > time(x.endsAt));
  return coupons
    .filter((c) => c.isActive && open(c))
    .map((coupon): CouponOption => {
      const usesLeft = coupon.usageLimit == null ? null : Math.max(0, coupon.usageLimit - (coupon.usedCount || 0));
      const no = (why: string): CouponOption => ({ coupon, offer: null, why, usesLeft });
      const promo = promotions.find((p) => p.id === coupon.promotionId);
      if (!promo || !promo.isActive || !open(promo)) return no("Su promoción no está vigente.");
      if (usesLeft === 0) return no("Ya se acabaron sus usos.");
      if (!appliesToProduct(promo.scope, product)) return no("No aplica a este producto.");
      if (promo.minSubtotal && price < promo.minSubtotal) return no(`Pide compra mínima de ${pesos(promo.minSubtotal)}.`);
      let off = promo.type === "PERCENT" ? price * (promo.value / 100) : promo.type === "FIXED" ? Math.min(promo.value, price) : 0;
      if (promo.minDiscountPct != null && off < price * (promo.minDiscountPct / 100)) return no("No aplica a este precio.");
      const capped = promo.maxDiscountPct != null && off > price * (promo.maxDiscountPct / 100);
      if (capped) off = price * (promo.maxDiscountPct! / 100);
      off = money2(off);
      if (!(off > 0)) return no("No baja el precio.");
      const ends = [time(coupon.endsAt), time(promo.endsAt)].filter((t) => !Number.isNaN(t));
      return {
        coupon, why: null, usesLeft,
        offer: {
          before: price, after: money2(price - off), code: coupon.code,
          label: promo.type === "PERCENT" && !capped ? `${promo.value}% de descuento` : `${pesos(off)} de descuento`,
          endsAt: ends.length ? Math.min(...ends) : null,
        },
      };
    })
    .sort((a, b) => Number(!a.offer) - Number(!b.offer) || a.coupon.code.localeCompare(b.coupon.code));
}

/** Descuento que se respeta por mensaje. `until` es un día (AAAA-MM-DD) completo en hora de México. */
export function directOffer(price: number | null, mode: DirectMode, value: number | null, until: string): Offer | null {
  if (!price || !value) return null;
  const after = money2(mode === "percent" ? price * (1 - value / 100) : mode === "amount" ? price - value : value);
  if (!(after > 0 && after < price)) return null;
  return {
    before: price, after, code: null,
    label: mode === "percent" ? `${value}% de descuento` : `${pesos(money2(price - after))} de descuento`,
    endsAt: /^\d{4}-\d{2}-\d{2}$/.test(until) ? Date.parse(`${until}T23:59:59-06:00`) : null,
  };
}

/** "Hasta el 31 de diciembre"; con hora si termina antes de que acabe el día, para no prometer de más */
export function untilLabel(ms: number) {
  const d = new Date(ms - 1); // a las 12:00 a.m. del 31 ya no sirve: el último día es el 30
  const day = d.toLocaleDateString("es-MX", { day: "numeric", month: "long", timeZone: MX });
  const hour = Number(d.toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: MX }));
  return `Hasta el ${day}${hour >= 23 ? "" : `, ${new Date(ms).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: MX })}`}`;
}

/** Lo que conviene saber antes de publicar */
export function offerNotice(offer: Offer, usesLeft: number | null, now: number): string | undefined {
  const lines = [
    !offer.code && "Este descuento no está en la tienda: ahí se cobra el precio completo. Tú lo respetas por mensaje.",
    offer.endsAt !== null && offer.endsAt < now + DAY_MS && "La promo termina antes que la historia, que dura 24 horas.",
    usesLeft !== null && usesLeft <= 5 && `Al cupón ${usesLeft === 1 ? "le queda 1 uso" : `le quedan ${usesLeft} usos`}.`,
  ].filter(Boolean);
  return lines.length ? lines.join(" ") : undefined;
}
export const mxToday = () => new Date().toLocaleDateString("en-CA", { timeZone: MX });
