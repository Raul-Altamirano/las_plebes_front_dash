// src/app/pages/StudioPage.tsx
// Estudio de contenido (Marketing › Estudio): elegir producto, armar y publicar una historia en IG y FB.
//
// Historia de foto con cuatro plantillas: producto con precio, nuevo ingreso, últimas piezas y lista de tallas. Lo demás sale como "Pronto".
// Dos pestañas: Crear y Publicadas (?tab=publicadas).
// Reglas de la API:
// - IG historias: sin stickers → el texto va impreso en la imagen; sin colaboradores ni ubicación.
// - TikTok: no hay historias por API.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, ChevronLeft, Loader2 } from "lucide-react";
import type { StoryNetwork } from "../../api/studio.api";
import { PublishDialog, type Destination } from "../components/studio/PublishDialog";
import { PublishedStories } from "../components/studio/PublishedStories";
import { drawStory, loadPhoto, toJpg, type StoryStyle } from "../components/studio/storyImage";
import { NEW_TAGS, TEMPLATES, asTemplate, pairs, stockLabel, stockOfPhoto, totalStock, type StoryTemplate } from "../components/studio/templates";
import { PhotoGrid, ProductList, pesos } from "../components/storefront/PhotoPicker";
import { Thumb } from "../components/planning/Thumb";
import { useAuth } from "../store/AuthContext";
import { useMetaConnection } from "../store/MetaConnectionContext";
import { useProducts } from "../store/ProductsContext";
import { usePublishedStories } from "../store/PublishedStoriesContext";
import { useEnsureLoaded } from "../hooks/useEnsureLoaded";
import { RefreshButton } from "../components/RefreshButton";
import { productPhotos, storePrice } from "../types/storefront";
import type { Product } from "../types/product";

// La API no permite links en historias: responderla es la acción que sí funciona (llega al DM)
type Cta = "reply" | "phone" | "none";
const CTAS: { id: Cta; label: string }[] = [
  { id: "reply", label: "Responder la historia" }, { id: "phone", label: "Mi WhatsApp" }, { id: "none", label: "Nada" },
];
const REPLY_TEXT = "Para comprar, responde esta historia";
const PHONE_KEY = "estudio.whatsapp";
const savedPhone = () => { try { return localStorage.getItem(PHONE_KEY) ?? ""; } catch { return ""; } };
const newest = (a: Product, b: Product) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
const fewest = (a: Product, b: Product) => totalStock(a) - totalStock(b);
const hasStock = (p: Product) => totalStock(p) > 0;
const added = (iso: string) => {
  const t = Date.parse(iso);
  return t ? `Agregado el ${new Date(t).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "America/Mexico_City" })}` : "";
};
const STYLES: { id: StoryStyle; label: string }[] = [{ id: "card", label: "Tarjeta" }, { id: "panel", label: "Panel" }];
const STYLE_KEY = "estudio.estilo";
const savedStyle = (): StoryStyle => {
  try { return localStorage.getItem(STYLE_KEY) === "panel" ? "panel" : "card"; } catch { return "card"; }
};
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

  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "publicadas" ? "publicadas" : "crear";
  const goTo = (t: "crear" | "publicadas") => setParams(t === "crear" ? {} : { tab: t }, { replace: true });
  // Crear se monta al visitarla y se queda (no se pierde lo armado); Publicadas se pide cada vez que se abre
  const [createSeen, setCreateSeen] = useState(tab === "crear");
  useEffect(() => { if (tab === "crear") setCreateSeen(true); }, [tab]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id); }, [tab]);
  const liveCount = usePublishedStories().liveCount(now);

  const [template, setTemplate] = useState<StoryTemplate>("precio");
  const [picked, setProduct] = useState<Product | null>(null);
  const { products, status: productsStatus, lastFetch: productsFetch, refresh: refreshProducts } = useProducts();
  // Con "Actualizar", la existencia del producto elegido también se renueva
  const product = useMemo(() => (picked ? products.find((p) => p.id === picked.id) ?? picked : null), [picked, products]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [priceText, setPriceText] = useState("");
  const [showPrice, setShowPrice] = useState(true);
  const [tag, setTag] = useState(NEW_TAGS[0]);
  const [showSizes, setShowSizes] = useState(true);
  const [hiddenSizes, setHiddenSizes] = useState<string[]>([]);
  const [showSoldOut, setShowSoldOut] = useState(true);
  const [cta, setCta] = useState<Cta>("reply");
  const [phone, setPhone] = useState(savedPhone);
  const [showHandle, setShowHandle] = useState(true);
  const [style, setStyle] = useState<StoryStyle>(savedStyle);
  const [wanted, setWanted] = useState<Record<StoryNetwork, boolean>>({ ig: true, fb: true });
  const [step, setStep] = useState(0); // solo móvil

  // A dónde se publica: la conexión de Meta, compartida con Canales
  const meta = useMetaConnection();
  useEnsureLoaded(meta.ensureLoaded);
  const dest = useMemo<Destination | null>(() => {
    const steps = meta.health?.steps;
    if (!steps || steps.pagina.status !== "ok" || !steps.pagina.pageId) return null;
    return {
      pageId: steps.pagina.pageId, pageName: steps.pagina.pageName ?? "Tu página",
      igUsername: steps.instagram.status === "ok" ? steps.instagram.username ?? null : null,
    };
  }, [meta.health]);
  const destError = meta.error ?? (meta.health && !dest ? "No hay una página de Facebook lista para publicar." : null);
  const destLoading = !dest && !destError;

  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [imgError, setImgError] = useState<string | null>(null);
  const [toPublish, setToPublish] = useState<Blob | null>(null);
  const [preparing, setPreparing] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const thumbs = useRef<Partial<Record<StoryStyle, HTMLCanvasElement | null>>>({});

  // ── Foto y dibujo ──
  useEffect(() => {
    setImg(null); setImgError(null);
    if (!photo) return;
    let current = true;
    loadPhoto(photo).then((b) => { if (current) setImg(b); }, (e) => { if (current) setImgError(e.message); });
    return () => { current = false; };
  }, [photo]);

  const isPrice = template === "precio";
  const isLast = template === "ultimas";
  const isSizes = template === "tallas";
  const withPrice = isPrice || showPrice; // en "Producto con precio" no se puede quitar
  const price = withPrice ? parsePrice(priceText) : null;
  const stock = useMemo(() => (product && !isPrice ? stockOfPhoto(product, photo) : null), [product, photo, isPrice]);
  // Al cambiar de color, las tallas que se quitaron ya no aplican
  useEffect(() => { setHiddenSizes([]); }, [product?.id, stock?.color]);
  const withSizes = isLast || isSizes || showSizes;
  const available = useMemo(() => stock?.sizes.filter((s) => s.stock > 0) ?? [], [stock]);
  const sizes = useMemo(
    () => (withSizes ? available.map((s) => s.size).filter((s) => !hiddenSizes.includes(s)) : []),
    [available, withSizes, hiddenSizes],
  );
  // Lo que se dibuja: en Lista de tallas las agotadas (y las que quites) pueden salir tachadas
  const drawn = useMemo(
    () => (isSizes && showSoldOut ? stock?.sizes.map((s) => ({ text: s.size, off: !sizes.includes(s.size) })) ?? [] : sizes.map((text) => ({ text }))),
    [isSizes, showSoldOut, stock, sizes],
  );
  const ctaText = cta === "reply" ? REPLY_TEXT : cta === "phone" && phone.trim() ? `WhatsApp: ${phone.trim()}` : null;
  const note = !stock || !withSizes ? null
    : sizes.length ? (isLast ? (sizes.length === 1 ? "Solo queda en:" : "Solo quedan en:") : (sizes.length === 1 ? "Talla disponible:" : "Tallas disponibles:"))
    // Producto sin tallas (bolsas, cintos): dice cuántas piezas quedan
    : isLast && !available.length && stock.total > 0 ? (stock.total === 1 ? "Solo queda 1 pieza" : `Solo quedan ${stock.total} piezas`)
    : null;
  const handle = dest ? (dest.igUsername ? `@${dest.igUsername}` : dest.pageName) : null;
  useEffect(() => {
    if (!product) return;
    const content = {
      title, price: priceLabel(price), cta: ctaText, bigSizes: isSizes, handle: showHandle ? handle : null, note, sizes: drawn,
      tag: isPrice || isSizes ? null : isLast ? { text: "Últimas piezas", tone: "last" as const } : { text: tag, tone: "new" as const },
    };
    if (canvas.current) drawStory(canvas.current, img, { ...content, style });
    for (const { id } of STYLES) { const c = thumbs.current[id]; if (c) drawStory(c, img, { ...content, style: id }, 0.2); }
  }, [img, title, price, ctaText, product, showHandle, handle, style, createSeen, template, tag, note, drawn]);

  const choose = (p: Product) => {
    setProduct(p); setTitle(p.name);
    const n = storePrice(p);
    setPriceText(n > 0 ? String(n) : "");
    setPhoto(productPhotos(p)[0]?.url ?? null);
  };

  const pickStyle = (id: StoryStyle) => {
    setStyle(id);
    try { localStorage.setItem(STYLE_KEY, id); } catch { /* sin almacenamiento: solo dura esta visita */ }
  };

  // "Editar antes" desde Publicadas: abre Crear con esa plantilla y producto, con su precio y existencia de hoy
  const [editId, setEditId] = useState<string | null>(null);
  const [editError, setEditError] = useState(false);
  const edit = (id: string, from: string | null) => { setTemplate(asTemplate(from)); setProduct(null); setPhoto(null); setEditError(false); setEditId(id); setStep(1); goTo("crear"); };
  useEffect(() => {
    if (!editId) return;
    const p = products.find((x) => x.id === editId);
    if (p) { choose(p); setEditId(null); }
    else if (productsStatus === "ready" || productsStatus === "error") { setEditId(null); setEditError(true); setStep(0); }
  }, [editId, products, productsStatus]);

  const networks = (["ig", "fb"] as StoryNetwork[]).filter((n) => wanted[n] && dest && (n === "fb" || dest.igUsername));
  const missing =
    !canPublish ? "Tu usuario no tiene permiso para publicar."
    : !product ? "Elige un producto."
    : !photo ? "Este producto no tiene fotos."
    : imgError ? imgError
    : !img ? "Cargando la foto…"
    : !title.trim() ? "Escribe el texto principal."
    : withPrice && price === null ? (isPrice ? "Escribe el precio." : "Escribe el precio o quítalo.")
    : isSizes && stock && !stock.sizes.length ? "Este producto no tiene tallas."
    : (isLast || isSizes) && stock && stock.total <= 0 ? (stock.color ? `Ya no hay existencia en ${stock.color}. Elige otra foto o producto.` : "Este producto ya no tiene existencia.")
    : (isLast || isSizes) && available.length && !sizes.length ? "Deja al menos una talla."
    : cta === "phone" && phone.replace(/\D/g, "").length < 10 ? "Escribe tu WhatsApp a 10 dígitos."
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
      <div className="space-y-2">
        <p className="text-sm font-semibold">Plantilla</p>
        <div role="radiogroup" aria-label="Plantilla" className="flex flex-wrap gap-2 text-[13px] font-semibold">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={template === t.id} onClick={() => setTemplate(t.id)}
              className={`min-h-[44px] lg:min-h-[36px] px-3 rounded-full border text-[13px] font-semibold inline-flex items-center gap-1.5 ${template === t.id ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}>
              {template === t.id && <Check className="w-3.5 h-3.5" />}{t.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-gray-500">Pronto: Promo o cupón.</p>
      </div>
      {editError && !product && <p role="alert" className="text-[13px] text-amber-900 bg-amber-50 rounded-lg px-3 py-2">No encontramos el producto de esa historia. Elige uno.</p>}
      {product ? (
        <div className="space-y-3 min-w-0">
          <button type="button" onClick={() => { setProduct(null); setPhoto(null); }} className="inline-flex items-center gap-1 min-h-[36px] text-sm text-gray-600 hover:text-gray-900">
            <ArrowLeft className="w-4 h-4" />Otro producto
          </button>
          <p className="font-semibold text-gray-900">{product.name}</p>
          <PhotoGrid photos={productPhotos(product)} selected={photo} onPick={setPhoto} />
        </div>
      ) : (
        <>
        {!isPrice && !isSizes && <p className="text-xs text-gray-500">{isLast ? "Primero los que tienen menos existencia." : "Primero los más nuevos."}</p>}
        <ProductList compare={isPrice || isSizes ? undefined : isLast ? fewest : newest} filter={isLast || isSizes ? hasStock : undefined}
          empty={isLast || isSizes ? "Ningún producto activo tiene existencia." : undefined}>
          {(p) => (
            <button key={p.id} type="button" onClick={() => choose(p)} className="w-full flex items-center gap-3 p-2 min-h-[60px] text-left hover:bg-gray-50">
              <Thumb url={productPhotos(p)[0]?.url} alt={p.name} size={48} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-gray-900 truncate">{p.name}</span>
                {!isPrice && <span className="block text-xs text-gray-500">{isLast || isSizes ? stockLabel(p) : [added(p.createdAt), hasStock(p) ? "" : "sin existencia"].filter(Boolean).join(" · ")}</span>}
              </span>
              <span className="text-sm text-gray-600">{pesos(storePrice(p))}</span>
            </button>
          )}
        </ProductList>
        </>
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
      <fieldset disabled={!product} className="space-y-3 disabled:opacity-50">
        <div className="space-y-2">
          <p className="text-sm font-semibold">Estilo</p>
          <div role="radiogroup" aria-label="Estilo" className="flex gap-3">
            {STYLES.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={style === s.id} onClick={() => pickStyle(s.id)}
                className={`w-[104px] p-2 rounded-xl border-2 text-[13px] font-semibold ${style === s.id ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-gray-200 text-gray-700"}`}>
                <span className="block aspect-[9/16] rounded-lg overflow-hidden bg-gray-100 mb-1.5">
                  <canvas ref={(c) => { thumbs.current[s.id] = c; }} aria-hidden className={`w-full h-full ${product ? "" : "invisible"}`} />
                </span>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Texto principal
          <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className="min-h-[44px] border border-gray-200 rounded-lg px-3 text-base lg:text-sm font-normal" />
        </label>
        {template === "nuevo" && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Etiqueta</p>
            <div role="radiogroup" aria-label="Etiqueta" className="flex flex-wrap gap-2 text-[13px] font-semibold">
              {NEW_TAGS.map((t) => (
                <button key={t} type="button" role="radio" aria-checked={tag === t} onClick={() => setTag(t)}
                  className={`min-h-[44px] lg:min-h-[36px] px-3 rounded-full border text-[13px] font-semibold ${tag === t ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}>{t}</button>
              ))}
            </div>
          </div>
        )}
        {stock && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Tallas con existencia{stock.color ? ` en ${stock.color}` : ""}</p>
              <RefreshButton status={productsStatus} lastFetch={productsFetch} onRefresh={refreshProducts} />
            </div>
            {isSizes && stock.sizes.length > available.length && (
              <label className="flex items-center gap-2.5 min-h-[44px] text-sm">
                <input type="checkbox" checked={showSoldOut} onChange={(e) => setShowSoldOut(e.target.checked)} className="w-[18px] h-[18px] accent-emerald-700" />
                Mostrar tachadas las agotadas
              </label>
            )}
            {template === "nuevo" && available.length > 0 && (
              <label className="flex items-center gap-2.5 min-h-[44px] text-sm">
                <input type="checkbox" checked={showSizes} onChange={(e) => setShowSizes(e.target.checked)} className="w-[18px] h-[18px] accent-emerald-700" />
                Mostrar las tallas en la imagen
              </label>
            )}
            {available.length > 0 && withSizes && (
              <>
                <div className="flex flex-wrap gap-2">
                  {available.map((s) => {
                    const on = !hiddenSizes.includes(s.size);
                    return (
                      <button key={s.size} type="button" aria-pressed={on} onClick={() => setHiddenSizes((h) => (on ? [...h, s.size] : h.filter((x) => x !== s.size)))}
                        className={`min-h-[44px] min-w-[52px] px-2.5 rounded-lg border text-center leading-tight ${on ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-gray-200 text-gray-400 line-through"}`}>
                        <span className="block text-sm font-semibold">{s.size}</span>
                        <span className="block text-[11px]">{pairs(s.stock)}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-gray-500">{isSizes && showSoldOut ? "Toca una talla para marcarla como agotada en la imagen." : "Toca una talla para quitarla de la imagen."} No cambia tu inventario.</p>
              </>
            )}
            {stock.total <= 0 && <p className="text-[13px] text-amber-900 bg-amber-50 rounded-lg px-3 py-2">No hay existencia{stock.color ? ` en ${stock.color}` : ""} según el inventario.</p>}
            {stock.mixed && <p className="text-[13px] text-amber-900 bg-amber-50 rounded-lg px-3 py-2">Esta foto no dice de qué color es, así que se juntan las tallas de todos los colores.</p>}
          </div>
        )}
        {!isPrice && (
          <label className="flex items-center gap-2.5 min-h-[44px] text-sm">
            <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} className="w-[18px] h-[18px] accent-emerald-700" />
            Mostrar el precio
          </label>
        )}
        {withPrice && <label className="flex flex-col gap-1.5 text-sm font-semibold max-w-[200px]">
          Precio
          <input value={priceText} inputMode="decimal" placeholder="Ej. 1299" onChange={(e) => setPriceText(e.target.value)} className="min-h-[44px] border border-gray-200 rounded-lg px-3 text-base lg:text-sm font-normal" />
        </label>}
        {handle && (
          <label className="flex items-center gap-2.5 min-h-[44px] text-sm">
            <input type="checkbox" checked={showHandle} onChange={(e) => setShowHandle(e.target.checked)} className="w-[18px] h-[18px] accent-emerald-700" />
            <span className="min-w-0 break-words">Mostrar {handle} arriba</span>
          </label>
        )}
        <div className="space-y-2">
          <p className="text-sm font-semibold">Cómo te compran</p>
          <div role="radiogroup" aria-label="Cómo te compran" className="flex flex-wrap gap-2">
            {CTAS.map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={cta === o.id} onClick={() => setCta(o.id)}
                className={`min-h-[44px] lg:min-h-[36px] px-3 rounded-full border text-[13px] font-semibold ${cta === o.id ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}>{o.label}</button>
            ))}
          </div>
          {cta === "phone" && (
            <input value={phone} type="tel" inputMode="tel" maxLength={20} aria-label="Número de WhatsApp" placeholder="55 1234 5678"
              onChange={(e) => { setPhone(e.target.value); try { localStorage.setItem(PHONE_KEY, e.target.value); } catch { /* sin almacenamiento */ } }}
              className="block w-full max-w-[200px] min-h-[44px] border border-gray-200 rounded-lg px-3 text-base lg:text-sm" />
          )}
          <p className="text-xs text-gray-500">
            {cta === "reply" ? "Su respuesta te llega como mensaje directo en Instagram o Messenger."
              : cta === "phone" ? "Sale escrito en la imagen; no se puede tocar." : "La imagen no dirá cómo comprar."}
          </p>
        </div>
      </fieldset>
    </section>
  );

  const destinations = (
    <section className="bg-white border border-gray-200 rounded-xl p-4 lg:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionTitle n={3}>Dónde</SectionTitle>
        <RefreshButton status={meta.status} lastFetch={meta.lastFetch} onRefresh={meta.refresh} />
      </div>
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
          {destError && <p role="alert" className="text-[13px] text-red-700">No se pudo actualizar: {destError}</p>}
          <p className="text-[13px] text-gray-500">TikTok no permite publicar historias desde otras apps.</p>
        </>
      ) : (
        <div className="text-sm space-y-2">
          <p className="text-red-700">{destError}</p>
          <p className="flex gap-4">
            <Link to="/canales?vista=meta" className="font-semibold text-emerald-700 underline">Revisar conexión</Link>
            <button type="button" onClick={() => void meta.refresh()} className="font-semibold text-gray-700 underline">Reintentar</button>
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
        <div className={`hidden items-center gap-3 ${tab === "crear" ? "lg:flex" : ""}`}>
          {missing && <span className="text-sm text-gray-500 max-w-xs text-right">{missing}</span>}
          {publishButton("min-h-[44px] px-5 rounded-lg text-sm")}
        </div>
      </div>

      <div role="tablist" aria-label="Estudio" className="flex gap-6 border-b border-gray-200">
        {([["crear", "Crear"], ["publicadas", "Publicadas"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => goTo(id)}
            className={`-mb-px min-h-[44px] border-b-2 text-sm whitespace-nowrap ${tab === id ? "border-emerald-600 text-gray-900 font-semibold" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
            {label}{id === "publicadas" && !!liveCount && <span className="font-semibold text-emerald-700"> · {liveCount} en vivo</span>}
          </button>
        ))}
      </div>

      {tab === "publicadas" && (
        <PublishedStories destination={dest} canPublish={canPublish} now={now} onEdit={edit} onCreate={() => goTo("crear")} />
      )}

      {createSeen && <div className={tab === "crear" ? "space-y-5" : "hidden"}>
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
      </div>}

      {dest && product && (
        <PublishDialog open={!!toPublish} onClose={() => setToPublish(null)} image={toPublish}
          networks={networks} destination={dest} product={{ id: product.id, name: product.name }} price={price} template={template} />
      )}
    </div>
  );
}
