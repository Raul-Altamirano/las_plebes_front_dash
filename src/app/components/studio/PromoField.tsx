// Formulario de la plantilla Promo: cupón de la tienda o descuento directo.
import { Link } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { RefreshButton } from "../RefreshButton";
import type { FetchStatus } from "../../store/ProductsContext";
import { mxToday, untilLabel, type CouponOption, type DirectMode, type Offer } from "./promo";

export type PromoKind = "coupon" | "direct";
export interface DirectDraft { mode: DirectMode; value: string; until: string }
const MODES: { id: DirectMode; label: string; hint: string }[] = [
  { id: "percent", label: "Porcentaje", hint: "Ej. 15" }, { id: "amount", label: "Pesos menos", hint: "Ej. 300" }, { id: "final", label: "Precio final", hint: "Ej. 2590" },
];
const chip = (on: boolean) => `min-h-[44px] lg:min-h-[36px] px-3 rounded-full border text-[13px] font-semibold ${on ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`;
const input = "min-h-[44px] w-full border border-gray-200 rounded-lg px-3 text-base lg:text-sm font-normal";

export function PromoField({ kind, onKind, options, coupon, onCoupon, canCoupons, status, error, lastFetch, onRefresh, direct, onDirect, offer, money, showUntil, onShowUntil }: {
  kind: PromoKind; onKind: (k: PromoKind) => void;
  options: CouponOption[]; coupon: CouponOption | null; onCoupon: (id: string) => void;
  canCoupons: boolean; status: FetchStatus; error: string | null; lastFetch: number | null; onRefresh: () => Promise<void>;
  direct: DirectDraft; onDirect: (d: DirectDraft) => void;
  offer: Offer | null; money: (n: number) => string;
  showUntil: boolean; onShowUntil: (v: boolean) => void;
}) {
  const mode = MODES.find((m) => m.id === direct.mode)!;
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-semibold">Tipo de promo</p>
        <div role="radiogroup" aria-label="Tipo de promo" className="flex flex-wrap gap-2">
          {([["coupon", "Cupón de la tienda"], ["direct", "Descuento directo"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={kind === id} onClick={() => onKind(id)} className={chip(kind === id)}>{label}</button>
          ))}
        </div>
        <p className="text-xs text-gray-500">{kind === "coupon" ? "La clienta escribe el código en la tienda y se le descuenta." : "Para vender por mensaje: tú respetas el precio. No cambia nada en la tienda."}</p>
      </div>

      {kind === "coupon" ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">Cupón</p>
            {canCoupons && <RefreshButton status={status} lastFetch={lastFetch} onRefresh={onRefresh} />}
          </div>
          {!canCoupons ? <p className="text-[13px] text-gray-600">Tu usuario no tiene permiso para ver los cupones. Puedes usar Descuento directo.</p>
            : error ? <p role="alert" className="text-[13px] text-red-700">{error}</p>
            : !lastFetch ? <p className="flex items-center gap-2 text-sm text-gray-600"><Loader2 className="w-4 h-4 animate-spin" />Cargando tus cupones…</p>
            : !options.length ? <p className="text-[13px] text-gray-600">No tienes cupones vigentes. <Link to="/coupons" className="font-semibold text-emerald-700 underline">Crear uno</Link></p>
            : (
              <div role="radiogroup" aria-label="Cupón" className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-60 overflow-y-auto">
                {options.map((o) => {
                  const on = o.coupon.id === coupon?.coupon.id;
                  return (
                    <button key={o.coupon.id} type="button" role="radio" aria-checked={on} disabled={!o.offer} onClick={() => onCoupon(o.coupon.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 min-h-[52px] text-left ${on ? "bg-emerald-50" : o.offer ? "hover:bg-gray-50" : "bg-gray-50"}`}>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm font-semibold truncate ${o.offer ? "text-gray-900" : "text-gray-500"}`}>{o.coupon.code}</span>
                        <span className="block text-xs text-gray-600">
                          {o.offer ? [o.offer.label, o.offer.endsAt !== null && untilLabel(o.offer.endsAt).toLowerCase(), o.usesLeft !== null && `${o.usesLeft} ${o.usesLeft === 1 ? "uso" : "usos"} por usar`].filter(Boolean).join(" · ") : o.why}
                        </span>
                      </span>
                      {on && <Check className="w-4 h-4 shrink-0 text-emerald-700" />}
                    </button>
                  );
                })}
              </div>
            )}
          {coupon?.offer && <p className="text-xs text-gray-500">El precio sale del catálogo y del cupón, igual que al pagar en la tienda.</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <div role="radiogroup" aria-label="Cómo escribir el descuento" className="flex flex-wrap gap-2">
            {MODES.map((m) => <button key={m.id} type="button" role="radio" aria-checked={direct.mode === m.id} onClick={() => onDirect({ ...direct, mode: m.id, value: "" })} className={chip(direct.mode === m.id)}>{m.label}</button>)}
          </div>
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <label className="flex flex-col gap-1.5 text-sm font-semibold min-w-0">
              {direct.mode === "percent" ? "Porcentaje" : direct.mode === "amount" ? "Pesos menos" : "Precio final"}
              <input value={direct.value} inputMode="decimal" placeholder={mode.hint} onChange={(e) => onDirect({ ...direct, value: e.target.value })} className={input} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold min-w-0">
              Hasta (opcional)
              <input type="date" value={direct.until} min={mxToday()} onChange={(e) => onDirect({ ...direct, until: e.target.value })} className={input} />
            </label>
          </div>
        </div>
      )}
      {offer && <p aria-live="polite" className="text-sm text-gray-700">De <s>{money(offer.before)}</s> a <strong>{money(offer.after)}</strong></p>}
      {offer?.endsAt && (
        <label className="flex items-center gap-2.5 min-h-[44px] lg:min-h-0 text-sm">
          <input type="checkbox" checked={showUntil} onChange={(e) => onShowUntil(e.target.checked)} className="w-[18px] h-[18px] accent-emerald-700" />
          Mostrar hasta cuándo
        </label>
      )}
    </div>
  );
}
