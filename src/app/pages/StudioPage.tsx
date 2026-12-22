// src/app/pages/StudioPage.tsx
// Estudio de contenido (Marketing › Estudio): elegir producto, armar y publicar una historia en IG y FB.
//
// Primera versión: historia de foto con "Producto con precio". Lo demás sale como "Pronto".
// Reglas de la API:
// - IG historias: sin stickers → el texto va impreso en la imagen; sin colaboradores ni ubicación.
// - TikTok: no hay historias por API.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, ChevronLeft, Loader2 } from "lucide-react";
import { getMetaHealth } from "../../api/channels";
import type { StoryNetwork } from "../../api/studio.api";
import { PublishDialog, type Destination } from "../components/studio/PublishDialog";
import { drawStory, loadPhoto, toJpg } from "../components/studio/storyImage";
import { PhotoGrid, ProductList, pesos } from "../components/storefront/PhotoPicker";
import { Thumb } from "../components/planning/Thumb";
import { useAuth } from "../store/AuthContext";
import { productPhotos, storePrice } from "../types/storefront";
import type { Product } from "../types/product";

const SOON_TEMPLATES = ["Promo o cupón", "Nuevo ingreso", "Últimas piezas", "Lista de tallas"];
const STEPS = ["Elegir", "Armar", "Publicar"];

function SectionTitle({ n, children }: { n: number; children: ReactNode }) {
  return <h3 className="text-xs font-bold tracking-wide text-gray-500 uppercase">{n} · {children}</h3>;
}

const Soon = () => <span className="text-[11px] font-medium text-gray-500">Pronto</span>;

/** "1,299.50" → 1299.5 · vacío o inválido → null */
const parsePrice = (s: string) => {
  const n = Number(s.replace(/[^\d.]/g, ""));
  return s.trim() && Number.isFinite(n) && n > 0 ? n : null;
};
const priceLabel = (n: number | null) =>
  n === null ? "" : Number.isInteger(n) ? pesos(n) : n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

export default function StudioPage() {
  const { hasPermission } = useAuth();
  const canPublish = hasPermission("meta:sync");

  const [product, setProduct] = useState<Product | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [priceText, setPriceText] = useState("");
  const [whatsapp, setWhatsapp] = useState(true);
  const [wanted, setWanted] = useState<Record<StoryNetwork, boolean>>({ ig: true, fb: true });
  const [step, setStep] = useState(0); // solo móvil

  const [dest, setDest] = useState<Destination | null>(null);
  const [destError, setDestError] = useState<string | null>(null);
  const [destLoading, setDestLoading] = useState(true);

  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [imgError, setImgError] = useState<string | null>(null);
  const [toPublish, setToPublish] = useState<Blob | null>(null);
  const [preparing, setPreparing] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  // ── A dónde se publica ──
  const loadDestination = useCallback(async () => {
    setDestLoading(true); setDestError(null);
    try {
      const { steps } = await getMetaHealth();
      if (steps.pagina.status !== "ok" || !steps.pagina.pageId) { setDest(null); setDestError("No hay una página de Facebook lista para publicar."); return; }
      setDest({
        pageId: steps.pagina.pageId, pageName: steps.pagina.pageName ?? "Tu página",
        igUsername: steps.instagram.status === "ok" ? steps.instagram.username ?? null : null,
      });
    } catch (e: any) {
      setDest(null); setDestError(e?.message ?? "No se pudo revisar la conexión con Meta.");
    } finally { setDestLoading(false); }
  }, []);
  useEffect(() => { void loadDestination(); }, [loadDestination]);

  // ── Foto y dibujo ──
  useEffect(() => {
    setImg(null); setImgError(null);
    if (!photo) return;
    let current = true;
    loadPhoto(photo).then((b) => { if (current) setImg(b); }, (e) => { if (current) setImgError(e.message); });
    return () => { current = false; };
  }, [photo]);

  const price = parsePrice(priceText);
  useEffect(() => {
    if (canvas.current && product) drawStory(canvas.current, img, { title, price: priceLabel(price), whatsapp });
  }, [img, title, price, whatsapp, product]);

  const choose = (p: Product) => {
    setProduct(p); setTitle(p.name);
    const n = storePrice(p);
    setPriceText(n > 0 ? String(n) : "");
    setPhoto(productPhotos(p)[0]?.url ?? null);
  };

  const networks = (["ig", "fb"] as StoryNetwork[]).filter((n) => wanted[n] && dest && (n === "fb" || dest.igUsername));
  const missing =
    !canPublish ? "Tu usuario no tiene permiso para publicar."
    : !product ? "Elige un producto."
    : !photo ? "Este producto no tiene fotos."
    : imgError ? imgError
    : !img ? "Cargando la foto…"
    : !title.trim() ? "Escribe el texto principal."
    : price === null ? "Escribe el precio."
    : destLoading ? "Revisando tu conexión con Meta…"
    : !dest ? destError
    : !networks.length ? "Elige Instagram o Facebook."
    : null;

  const openPublish = async () => {
    if (missing || !canvas.current || preparing) return;
    setPreparing(true);
    try { setToPublish(await toJpg(canvas.current)); }
    catch (e: any) { setImgError(e.message); }
    finally { setPreparing(false); }
  };

  // ── Bloques ──
  const pick = (
    <section className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
      <SectionTitle n={1}>Qué publicar</SectionTitle>
      {product ? (
        <div className="space-y-3 min-w-0">
          <button type="button" onClick={() => { setProduct(null); setPhoto(null); }} className="inline-flex items-center gap-1 min-h-[36px] text-sm text-gray-600 hover:text-gray-900">
            <ArrowLeft className="w-4 h-4" />Otro producto
          </button>
          <p className="font-semibold text-gray-900">{product.name}</p>
          <PhotoGrid photos={productPhotos(product)} selected={photo} onPick={setPhoto} />
        </div>
      ) : (
        <ProductList>
          {(p) => (
            <button key={p.id} type="button" onClick={() => choose(p)} className="w-full flex items-center gap-3 p-2 min-h-[60px] text-left hover:bg-gray-50">
              <Thumb url={productPhotos(p)[0]?.url} alt={p.name} size={48} />
              <span className="min-w-0 flex-1 text-sm font-medium text-gray-900 truncate">{p.name}</span>
              <span className="text-sm text-gray-600">{pesos(storePrice(p))}</span>
            </button>
          )}
        </ProductList>
      )}
    </section>
  );

  const build = (
    <section className="bg-white border border-gray-200 rounded-xl p-4 lg:p-5 space-y-5">
      <SectionTitle n={2}>Armar</SectionTitle>
      <div className="space-y-2">
        <p className="text-sm font-semibold">Formato</p>
        <div className="flex gap-1 bg-gray-100 rounded-xl p-1 text-sm font-semibold text-center">
          <span className="flex-1 min-h-[44px] rounded-lg bg-white shadow-sm flex items-center justify-center">Historia</span>
          <span className="flex-1 min-h-[44px] flex flex-col items-center justify-center text-gray-400 leading-tight">Reel<Soon /></span>
          <span className="flex-1 min-h-[44px] flex flex-col items-center justify-center text-gray-400 leading-tight">Publicación<Soon /></span>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">Plantilla</p>
        <div className="flex flex-wrap gap-2 text-[13px] font-semibold">
          <span className="min-h-[36px] px-3 rounded-full border border-emerald-600 bg-emerald-50 text-emerald-800 inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5" />Producto con precio</span>
          {SOON_TEMPLATES.map((t) => (
            <span key={t} className="min-h-[36px] px-3 rounded-full border border-gray-200 text-gray-400 inline-flex items-center gap-1.5">{t}<Soon /></span>
          ))}
        </div>
      </div>
      <fieldset disabled={!product} className="space-y-3 disabled:opacity-50">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Texto principal
          <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className="min-h-[44px] border border-gray-200 rounded-lg px-3 text-base lg:text-sm font-normal" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold max-w-[200px]">
          Precio
          <input value={priceText} inputMode="decimal" placeholder="Ej. 1299" onChange={(e) => setPriceText(e.target.value)} className="min-h-[44px] border border-gray-200 rounded-lg px-3 text-base lg:text-sm font-normal" />
        </label>
        <label className="flex items-center gap-2.5 min-h-[44px] text-sm">
          <input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} className="w-[18px] h-[18px] accent-emerald-700" />
          Agregar “Pídelo por WhatsApp” dentro de la imagen
        </label>
      </fieldset>
    </section>
  );

  const destinations = (
    <section className="bg-white border border-gray-200 rounded-xl p-4 lg:p-5 space-y-3">
      <SectionTitle n={3}>Dónde</SectionTitle>
      {destLoading ? (
        <p className="flex items-center gap-2 text-sm text-gray-600"><Loader2 className="w-4 h-4 animate-spin" />Revisando tu conexión con Meta…</p>
      ) : dest ? (
        <>
          {([["ig", "Instagram", dest.igUsername ? `@${dest.igUsername}` : "Sin Instagram ligado"], ["fb", "Facebook", dest.pageName]] as const).map(([id, label, name]) => {
            const available = id === "fb" || !!dest.igUsername;
            return (
              <label key={id} className={`flex items-center gap-3 min-h-[44px] text-sm ${available ? "" : "opacity-50"}`}>
                <input type="checkbox" disabled={!available} checked={available && wanted[id]} onChange={(e) => setWanted((w) => ({ ...w, [id]: e.target.checked }))} className="w-[18px] h-[18px] accent-emerald-700" />
                <span className="min-w-0"><span className="block font-semibold text-gray-900">{label}</span><span className="block text-gray-600 truncate">{name}</span></span>
              </label>
            );
          })}
          <p className="text-[13px] text-gray-500">TikTok no permite publicar historias desde otras apps.</p>
        </>
      ) : (
        <div className="text-sm space-y-2">
          <p className="text-red-700">{destError}</p>
          <p className="flex gap-4">
            <Link to="/canales?vista=meta" className="font-semibold text-emerald-700 underline">Revisar conexión</Link>
            <button type="button" onClick={() => void loadDestination()} className="font-semibold text-gray-700 underline">Reintentar</button>
          </p>
        </div>
      )}
    </section>
  );

  // Un solo canvas para escritorio y móvil: lo que se ve es exactamente lo que se publica
  const preview = (
    <section className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
      <h3 className="text-xs font-bold tracking-wide text-gray-500 uppercase">Vista previa</h3>
      <div className="relative mx-auto w-[220px] lg:w-[270px] aspect-[9/16] rounded-2xl overflow-hidden bg-gray-100 border border-gray-200">
        <canvas ref={canvas} role="img" aria-label={product ? `Historia de ${title}` : "Vista previa vacía"} className={`w-full h-full ${product ? "" : "invisible"}`} />
        {!product && <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-gray-500">Elige un producto para ver tu historia</p>}
        {product && photo && !img && !imgError && <Loader2 className="absolute top-1/3 left-1/2 -translate-x-1/2 w-7 h-7 animate-spin text-gray-500" />}
      </div>
      {imgError && <p role="alert" className="text-[13px] text-red-700">{imgError}</p>}
    </section>
  );

  const publishButton = (cls: string) => (
    <button type="button" disabled={!!missing || preparing} onClick={() => void openPublish()} className={`${cls} bg-emerald-700 text-white font-semibold disabled:opacity-50`}>
      Publicar ahora
    </button>
  );
  const at = (s: number) => (step === s ? "" : "hidden lg:block");

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-28 lg:pb-10">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[260px]">
          <h2 className="text-xl font-semibold text-gray-900">Estudio</h2>
          <p className="text-sm text-gray-500">Arma una historia con tu producto y publícala en Instagram y Facebook.</p>
        </div>
        <div className="hidden lg:flex items-center gap-3">
          {missing && <span className="text-sm text-gray-500 max-w-xs text-right">{missing}</span>}
          {publishButton("min-h-[44px] px-5 rounded-lg text-sm")}
        </div>
      </div>

      <div className="flex gap-1.5 lg:hidden">
        {STEPS.map((s, i) => (
          <button key={s} type="button" onClick={() => setStep(i)} aria-current={i === step} className="flex-1 flex flex-col gap-1.5 text-left min-h-[36px]">
            <span className={`h-1 w-full rounded ${i <= step ? "bg-emerald-700" : "bg-gray-200"}`} />
            <span className={`text-xs ${i === step ? "font-bold text-emerald-700" : "font-medium text-gray-500"}`}>{s}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 items-start lg:grid-cols-[300px_minmax(0,1fr)_304px]">
        <div className={at(0)}>{pick}</div>
        <div className={`space-y-5 min-w-0 ${step === 0 ? "hidden lg:block" : ""}`}>
          <div className={at(1)}>{build}</div>
          <div className={at(2)}>{destinations}</div>
        </div>
        <div className={step === 0 ? "hidden lg:block" : ""}>{preview}</div>
      </div>

      {/* Móvil: por pasos */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-gray-200 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {step === 2 && missing && <p className="pb-2 text-[13px] text-gray-600">{missing}</p>}
        <div className="flex gap-2.5">
          <button type="button" onClick={() => setStep((s) => s - 1)} disabled={step === 0}
            className="flex-1 min-h-[48px] rounded-xl border border-gray-200 bg-white text-[15px] font-semibold text-gray-700 disabled:opacity-40 flex items-center justify-center gap-1">
            <ChevronLeft className="w-4 h-4" />Atrás
          </button>
          {step < 2 ? (
            <button type="button" disabled={!product} onClick={() => setStep((s) => s + 1)} className="flex-[2] min-h-[48px] rounded-xl bg-emerald-700 text-white text-[15px] font-semibold disabled:opacity-50">
              Siguiente: {STEPS[step + 1]}
            </button>
          ) : publishButton("flex-[2] min-h-[48px] rounded-xl text-[15px]")}
        </div>
      </div>

      {dest && product && (
        <PublishDialog open={!!toPublish} onClose={() => setToPublish(null)} image={toPublish}
          networks={networks} destination={dest} product={{ id: product.id, name: product.name }} price={price} />
      )}
    </div>
  );
}
