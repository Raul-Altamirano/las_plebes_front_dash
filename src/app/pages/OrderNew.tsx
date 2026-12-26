// Pedido manual. Celular: cinco tarjetas que se deslizan (Producto → Talla → Nota → Cliente → Cobro).
// Escritorio: productos a la izquierda y la nota a la derecha.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { ArrowLeft, Loader2, X } from "lucide-react";
import { useOrders } from "../store/OrdersContext";
import { useProducts } from "../store/ProductsContext";
import { useAuth } from "../store/AuthContext";
import { useToast } from "../store/ToastContext";
import { useEnsureLoaded } from "../hooks/useEnsureLoaded";
import { useIsMobile } from "../components/ui/use-mobile";
import { buildCatalog, money, type PickProduct } from "../components/orders/new/catalog";
import { toOrderBody, useOrderDraft } from "../components/orders/new/useOrderDraft";
import { StepDeck, StepTabs, type DeckStep } from "../components/orders/new/StepDeck";
import {
  CustomerFields, DeliveryFields, OptionPicker, OrderLines, PaymentFields, piecesLabel, ProductPicker, TotalsSummary,
} from "../components/orders/new/parts";

const LINES = 2, PAYMENT = 4;

export default function OrderNew() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { showToast } = useToast();
  const { currentUser } = useAuth();
  const { createOrder } = useOrders();
  const { products, status, error: loadError, refresh, ensureLoaded } = useProducts();
  useEnsureLoaded(ensureLoaded);

  const api = useOrderDraft(currentUser?.id ?? "");
  const { draft, problems, totals } = api;
  const catalog = useMemo(() => buildCatalog(products), [products]);

  const [openId, setOpenId] = useState<string | null>(null);
  const [colorKey, setColorKey] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(0);
  const [tried, setTried] = useState(false); // ya se intentó crear: se marca lo que falta
  const [saving, setSaving] = useState<"order" | "draft" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = catalog.find((p) => p.id === openId) ?? null;
  // Escritorio: si el producto se tocó muy abajo, se sube a sus tallas
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!openId || isMobile || !panel.current) return;
    if (panel.current.getBoundingClientRect().top < 80) panel.current.scrollIntoView({ block: "start" });
  }, [openId, isMobile]);
  const go = (n: number) => { setStep(n); setSeen((s) => Math.max(s, n)); };

  const openProduct = (p: PickProduct, color?: string) => {
    if (p.single) { api.add(p.single); return; }
    setOpenId(p.id);
    // El color que se buscó; si no, el primero que tenga existencia
    setColorKey(color ?? p.colors.find((c) => c.options.some((o) => o.stock > 0))?.key ?? p.colors[0]?.key ?? null);
    go(1);
  };

  const save = async (kind: "order" | "draft") => {
    if (saving) return;
    const [where, message] = problems.product ? [0, problems.product] : problems.lines ? [LINES, problems.lines] : problems.payment ? [PAYMENT, problems.payment] : [null, null];
    if (message) { setTried(true); setError(message); if (where !== null) go(where); return; }
    setError(null);
    setSaving(kind);
    try {
      const order = await createOrder(toOrderBody(draft, kind === "draft" ? "DRAFT" : draft.paid ? "PAID" : "PLACED"));
      api.reset();
      showToast("success", kind === "draft" ? `Borrador ${order.orderNumber} guardado` : `Pedido ${order.orderNumber} creado`);
      navigate(`/orders/${order.id}`);
    } catch (err) {
      setError((err as { message?: string } | null)?.message || "No se pudo crear el pedido. Intenta de nuevo.");
    } finally {
      setSaving(null);
    }
  };
  // El aviso se quita solo cuando ya se corrigió
  const pending = problems.product ?? problems.lines ?? problems.payment;
  useEffect(() => { if (!pending) { setTried(false); setError(null); } }, [pending]);

  const clear = () => {
    if (!window.confirm("¿Vaciar este pedido? Se borra lo que llevas.")) return;
    api.reset(); setOpenId(null); setStep(0); setSeen(0); setError(null); setTried(false);
  };
  const dirty = draft.lines.length > 0 || !!(draft.name || draft.phone);

  const productPicker = (gridClass: string, onManual?: () => void, autoFocus = false) => (
    <ProductPicker catalog={catalog} api={api} selectedId={isMobile ? null : openId} onOpen={openProduct} gridClass={gridClass} onManual={onManual} autoFocus={autoFocus}
      loading={status === "loading" || status === "idle"} error={loadError} onRetry={refresh} />
  );
  const errorBox = error && <p role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">{error}</p>;
  const spin = <Loader2 className="w-4 h-4 animate-spin" />;
  const primary = "min-h-12 rounded-xl bg-emerald-700 text-white font-bold hover:bg-emerald-800 disabled:opacity-60 flex items-center justify-center gap-2";
  const secondary = "min-h-12 rounded-xl border border-gray-300 bg-white text-gray-900 font-semibold hover:bg-gray-50 disabled:opacity-60 flex items-center justify-center gap-2";

  if (isMobile) {
    const visited = (n: number) => n < seen || (n === seen && n !== step);
    const state = (n: number, bad: boolean, good: boolean): DeckStep["state"] => (!visited(n) && !(tried && bad) ? "idle" : bad ? "warn" : good ? "ok" : "idle");
    const has = draft.lines.length > 0;
    const optionLabel = open?.optionLabel ?? "Talla";
    const steps: DeckStep[] = [
      { id: "product", tab: "Producto", title: "¿Qué se lleva?", state: state(0, !!problems.product && (tried || seen >= LINES), has),
        content: productPicker("grid-cols-2", () => { api.addManual(); go(LINES); }) },
      { id: "option", tab: optionLabel, title: open?.colors.some((c) => c.name) ? `Color y ${optionLabel.toLowerCase()}` : optionLabel, state: state(1, false, has),
        content: open
          ? <><OptionPicker product={open} colorKey={colorKey} onColor={setColorKey} api={api} optionClass="grid-cols-3" />
              <button type="button" onClick={() => go(0)} className="w-full min-h-11 rounded-lg border border-dashed border-gray-400 text-sm font-semibold text-gray-700">+ Otro producto</button></>
          : <><p className="text-sm text-gray-600">Elige un producto y aquí salen sus opciones.</p>
              <button type="button" onClick={() => go(0)} className={`w-full ${secondary}`}>Ver productos</button></> },
      { id: "lines", tab: "Nota", title: "Tu nota", state: state(LINES, !!problems.lines, has), content: <OrderLines api={api} showErrors={tried} /> },
      { id: "customer", tab: "Cliente", title: "Cliente y entrega", state: state(3, false, !!(draft.name || draft.phone)),
        content: <><CustomerFields api={api} /><DeliveryFields api={api} /></> },
      { id: "payment", tab: "Cobro", title: "Cobro", state: state(PAYMENT, !!problems.payment, true),
        content: <><PaymentFields api={api} /><TotalsSummary api={api} /></> },
    ];
    const last = step === steps.length - 1;
    return createPortal(
      <div role="dialog" aria-modal="true" aria-label="Nuevo pedido" className="fixed inset-0 z-40 h-dvh bg-slate-200 text-gray-900 flex flex-col">
        <header className="shrink-0 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 space-y-2">
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Salir (se queda guardado)" onClick={() => navigate("/orders")} className="w-11 h-11 -ml-1 flex items-center justify-center"><X className="w-5 h-5" /></button>
            <h1 className="text-lg font-bold">Nuevo pedido</h1>
            {dirty && <button type="button" onClick={clear} className="ml-auto min-h-11 px-3 text-sm font-semibold text-gray-700">Vaciar</button>}
          </div>
          <StepTabs steps={steps} step={step} onStep={go} />
        </header>
        <StepDeck steps={steps} step={step} onStep={go} />
        <footer className="shrink-0 bg-white border-t border-gray-300 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2.5">
          {errorBox}
          <div className="flex items-baseline justify-between" aria-live="polite"><span className="text-sm text-gray-700">{piecesLabel(draft, totals.pieces)}</span><b className="text-xl">{money(totals.total)}</b></div>
          {last ? (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={!!saving} onClick={() => save("draft")} className={secondary}>{saving === "draft" && spin}Borrador</button>
              <button type="button" disabled={!!saving} onClick={() => save("order")} className={primary}>{saving === "order" && spin}Crear pedido</button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button type="button" disabled={step === 0} onClick={() => go(step - 1)} className={secondary}>Anterior</button>
              <button type="button" onClick={() => go(step + 1)} className="col-span-2 min-h-12 rounded-xl bg-gray-900 text-white font-bold">Siguiente: {steps[step + 1].tab}</button>
            </div>
          )}
        </footer>
      </div>,
      document.body,
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Volver a Pedidos" onClick={() => navigate("/orders")} className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="text-2xl font-bold text-gray-900">Nuevo pedido</h1>
        {dirty && <button type="button" onClick={clear} className="ml-auto min-h-10 px-3 rounded-lg text-sm font-semibold text-gray-700 hover:bg-gray-100">Vaciar</button>}
      </div>
      <div className="grid gap-5 items-start lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-4">
          {open && (
            <section ref={panel} aria-label="Color y talla" className="scroll-mt-24 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <OptionPicker product={open} colorKey={colorKey} onColor={setColorKey} api={api} optionClass="grid-cols-[repeat(auto-fill,minmax(88px,1fr))]" />
            </section>
          )}
          {productPicker("grid-cols-[repeat(auto-fill,minmax(150px,1fr))]", undefined, true)}
        </div>
        <section aria-label="Nota" className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm space-y-5 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
          <OrderLines api={api} showErrors={tried} />
          <CustomerFields api={api} />
          <DeliveryFields api={api} />
          <PaymentFields api={api} />
          <TotalsSummary api={api} />
          {errorBox}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={!!saving} onClick={() => save("draft")} className={secondary}>{saving === "draft" && spin}Guardar borrador</button>
            <button type="button" disabled={!!saving} onClick={() => save("order")} className={primary}>{saving === "order" && spin}Crear pedido</button>
          </div>
        </section>
      </div>
    </div>
  );
}
