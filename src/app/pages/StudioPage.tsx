// src/app/pages/StudioPage.tsx
// Estudio de contenido (Marketing › Estudio): elegir producto, armar y publicar una historia en IG y FB.
//
// Historia de foto con cinco plantillas: producto con precio, nuevo ingreso, últimas piezas, lista de tallas y promo. Lo demás sale como "Pronto".
// Dos pestañas: Crear y Publicadas (?tab=publicadas).
// Escritorio: una tarjeta (producto y vista previa | plantillas y formulario).
// Celular: editor de pantalla completa (?editar=1), así "atrás" lo cierra sin perder lo armado.
// Reglas de la API:
// - IG historias: sin stickers → el texto va impreso en la imagen; sin colaboradores ni ubicación.
// - TikTok: no hay historias por API.
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loader2, Search } from "lucide-react";
import type { StoryNetwork } from "../../api/studio.api";
import { PublishDialog, type Destination } from "../components/studio/PublishDialog";
import { PublishedStories } from "../components/studio/PublishedStories";
import { ColorFields, MobileColorBar, type ColorProps } from "../components/studio/ColorPicker";
import { BLACK, CARD_COLORS, FINISHES, cleanHex, type CardColor, type Finish } from "../components/studio/cardColor";
import { MobileEditor, type Bar } from "../components/studio/MobileEditor";
import { PublishCards } from "../components/studio/PublishCards";
import { PhotoStrip } from "../components/studio/PhotoStrip";
import { MobileMoveBar, MoveBar, StoryPreview, StoryThumb, ZoomBar, useDesktop, type Piece } from "../components/studio/StoryPreview";
import { TemplateCarousel } from "../components/studio/TemplateCarousel";
import { START_VIEW, drawStory, loadPhoto, toJpg, type PhotoView, type Placement, type StoryContent, type StoryStyle } from "../components/studio/storyImage";
import { NEW_TAGS, asTemplate, templateLabel, pairs, shortSizes, stockLabel, stockOfPhoto, totalStock, type StoryTemplate } from "../components/studio/templates";
import { PromoField, type DirectDraft, type PromoKind } from "../components/studio/PromoField";
import { couponOptions, directOffer, offerNotice, untilLabel } from "../components/studio/promo";
import { useCoupons } from "../store/CouponsContext";
import { usePromotions } from "../store/PromotionsContext";
import { ProductList, pesos } from "../components/storefront/PhotoPicker";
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
const COLOR_KEY = "estudio.color", FINISH_KEY = "estudio.acabado";
const saved = <T extends string>(key: string, options: readonly T[], or: T): T => {
  try { const v = localStorage.getItem(key) as T; return options.includes(v) ? v : or; } catch { return or; }
};
const save = (key: string, v: string) => { try { localStorage.setItem(key, v); } catch { /* sin almacenamiento: solo dura esta visita */ } };

// Dónde quedó la tarjeta o el panel la última vez: la siguiente historia empieza igual
const placeKey = (s: StoryStyle) => `estudio.posicion.${s}`;
const startView = (s: StoryStyle): PhotoView => {
  try { return { ...START_VIEW, card: Number(localStorage.getItem(placeKey(s))) || 0 }; } catch { return START_VIEW; }
};

/** Con lo que se dibujan las plantillas antes de elegir producto */
const SAMPLE = { title: "Tu producto", price: "$1,299", sizes: ["23", "24", "25"] };
const TAG_OF: Record<string, StoryContent["tag"]> = { ultimas: { text: "Últimas piezas", tone: "last" } };
const SAMPLE_PROMO = { tag: { text: "15% de descuento", tone: "promo" as const }, price: "$1,104", oldPrice: "$1,299" };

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
  const [newSizes, setNewSizes] = useState(true);
  const [promoSizes, setPromoSizes] = useState(false); // en Promo las tallas van apagadas: ya lleva precio, código y fecha
  const [kind, setKind] = useState<PromoKind>("coupon");
  const [showUntil, setShowUntil] = useState(true);
  const [couponId, setCouponId] = useState<string | null>(null);
  const [direct, setDirect] = useState<DirectDraft>({ mode: "percent", value: "", until: "" });
  const [hiddenSizes, setHiddenSizes] = useState<string[]>([]);
  const [cta, setCta] = useState<Cta>("reply");
  const [phone, setPhone] = useState(savedPhone);
  const [showHandle, setShowHandle] = useState(true);
  const [style, setStyle] = useState<StoryStyle>(savedStyle);
  const [cardColor, setCardColor] = useState<CardColor>(() => saved<CardColor>(COLOR_KEY, [...CARD_COLORS.map((c) => c.id), "bota"], "negro"));
  const [finish, setFinish] = useState<Finish>(() => saved(FINISH_KEY, FINISHES.map((f) => f.id), "solid"));
  const [wanted, setWanted] = useState<Record<StoryNetwork, boolean>>({ ig: true, fb: true });
  const [view, setView] = useState<PhotoView>(() => startView(savedStyle()));
  const [piece, setPiece] = useState<Piece>("photo");
  const [placed, setPlaced] = useState<Placement | null>(null);
  // Se redibuja seguido: si nada cambió de lugar, no hay que volver a pintar la página
  const onPlaced = useCallback((p: Placement) => setPlaced((old) => (JSON.stringify(old) === JSON.stringify(p) ? old : p)), []);
  const [picks, setPicks] = useState(0); // cierra la lista del editor aunque se escoja el mismo
  const [picking, setPicking] = useState(false); // escritorio: buscando otro producto
  const [bar, setBar] = useState<Bar | null>(null); // celular: controles de mover o de color en la barra de abajo
  const [round, setRound] = useState(0); // historias terminadas: la lista empieza limpia
  const top = useRef<HTMLDivElement>(null);
  const desktop = useDesktop();
  const editing = !desktop && params.get("editar") === "1" && !!product;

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

  // ── Foto y dibujo ──
  useEffect(() => {
    setImg(null); setImgError(null); setPiece("photo");
    // Otra foto del mismo producto: la tarjeta y el @ se quedan donde los puso
    setView((v) => ({ ...v, zoom: 1, dx: 0, dy: 0 }));
    if (!photo) return;
    let current = true;
    loadPhoto(photo).then((b) => { if (current) setImg(b); }, (e) => { if (current) setImgError(e.message); });
    return () => { current = false; };
  }, [photo]);

  const isPrice = template === "precio";
  const isLast = template === "ultimas";
  const isSizes = template === "tallas";
  const isPromo = template === "promo";
  const showSizes = isPromo ? promoSizes : newSizes;
  const setShowSizes = isPromo ? setPromoSizes : setNewSizes;
  const withPrice = isPrice || showPrice; // en "Producto con precio" no se puede quitar

  // Promo: los cupones se piden hasta que se usa la plantilla
  const promotions = usePromotions(), coupons = useCoupons();
  const canCoupons = hasPermission("coupon:read") && hasPermission("promo:read");
  useEffect(() => { if (isPromo && canCoupons) { promotions.ensureLoaded(); coupons.ensureLoaded(); } });
  // El cupón se calcula con el precio del catálogo, como al pagar; el directo, con el que se escriba
  const options = useMemo(
    () => (product && isPromo ? couponOptions(coupons.coupons, promotions.promotions, product, storePrice(product), now) : []),
    [product, isPromo, coupons.coupons, promotions.promotions, now],
  );
  const coupon = options.find((o) => o.offer && o.coupon.id === couponId) ?? options.find((o) => o.offer) ?? null;
  const offer = useMemo(
    () => (kind === "coupon" ? coupon?.offer ?? null : directOffer(parsePrice(priceText), direct.mode, parsePrice(direct.value), direct.until)),
    [kind, coupon, priceText, direct],
  );
  const promoReady = !!promotions.lastFetch && !!coupons.lastFetch;
  const price = !withPrice ? null : isPromo ? offer?.after ?? null : parsePrice(priceText);
  const stock = useMemo(() => (product ? stockOfPhoto(product, photo) : null), [product, photo]);
  // Al cambiar de color, las tallas que se quitaron ya no aplican
  useEffect(() => { setHiddenSizes([]); }, [product?.id, stock?.color]);
  const withSizes = isLast || isSizes || showSizes; // si el formulario deja escoger tallas
  const available = useMemo(() => stock?.sizes.filter((s) => s.stock > 0) ?? [], [stock]);
  const sizes = useMemo(() => available.map((s) => s.size).filter((s) => !hiddenSizes.includes(s)), [available, hiddenSizes]);
  // Lo que se dibuja: máximo 6; si son más, por rangos ("25 al 30")
  const drawn = useMemo(() => shortSizes(sizes, stock?.sizes.map((s) => s.size) ?? []), [sizes, stock]);
  // El color que la foto tiene en el catálogo; sin él, "de la bota" sale en negro
  const boot = useMemo(() => {
    const g = product?.colorGroups?.find((x) => x.images?.some((i) => i.url === photo));
    const v = g ? product?.variants?.find((x) => x.colorId === g.colorId && x.colorHex) : product?.variants?.find((x) => x.images?.some((i) => i.url === photo));
    const hex = cleanHex(g?.colorHex) ?? cleanHex(v?.colorHex);
    return hex ? { hex, name: g?.colorName ?? v?.color ?? "" } : null;
  }, [product, photo]);
  const cardHex = cardColor === "bota" ? boot?.hex ?? BLACK : CARD_COLORS.find((c) => c.id === cardColor)!.hex;
  const ctaText = cta === "reply" ? REPLY_TEXT : cta === "phone" && phone.trim() ? `WhatsApp: ${phone.trim()}` : null;
  const handle = dest ? (dest.igUsername ? `@${dest.igUsername}` : dest.pageName) : null;

  // Lo que dibuja cada plantilla con el producto elegido (o con un ejemplo)
  const contentOf = useCallback((t: string): StoryContent => {
    const last = t === "ultimas";
    const list = !product ? SAMPLE.sizes : drawn;
    const showList = last || t === "tallas" || (t === "nuevo" && newSizes) || (t === "promo" && promoSizes);
    const promo = t !== "promo" ? null : !product ? SAMPLE_PROMO
      : offer ? { tag: { text: offer.label, tone: "promo" as const }, price: priceLabel(offer.after), oldPrice: priceLabel(offer.before) }
      : { tag: { text: "Promo", tone: "promo" as const }, price: priceLabel(parsePrice(priceText)), oldPrice: null };
    const one = !product ? false : sizes.length === 1;
    const total = stock?.total ?? 0;
    return {
      title: product ? title : SAMPLE.title,
      price: promo ? (showPrice || !product ? promo.price : "") : !product ? SAMPLE.price : t === "precio" || showPrice ? priceLabel(parsePrice(priceText)) : "",
      cta: ctaText, style, color: cardHex, finish, handle: showHandle ? handle : null, bigSizes: t === "tallas",
      sizes: showList ? list : [],
      note: !showList ? null
        : list.length ? (last ? (one ? "Solo queda en:" : "Solo quedan en:") : one ? "Talla disponible:" : "Tallas disponibles:")
        // Producto sin tallas (bolsas, cintos): dice cuántas piezas quedan
        : last && !available.length && total > 0 ? (total === 1 ? "Solo queda 1 pieza" : `Solo quedan ${total} piezas`)
        : null,
      oldPrice: promo && showPrice ? promo.oldPrice : null,
      code: t === "promo" && product ? offer?.code ?? null : null,
      until: t === "promo" && product && showUntil && offer?.endsAt ? untilLabel(offer.endsAt) : null,
      tag: promo ? promo.tag : t === "nuevo" ? { text: tag, tone: "new" } : TAG_OF[t] ?? null,
    };
  }, [product, title, priceText, showPrice, ctaText, style, cardHex, finish, showHandle, handle, drawn, sizes, newSizes, promoSizes, offer, showUntil, stock, available, tag]);
  const content = useMemo(() => contentOf(template), [contentOf, template]);
  // Las miniaturas siguen a la foto un instante después, para que moverla se sienta fluido
  const thumbView = useDeferredValue(view);

  const openEditor = () => setParams({ editar: "1" });
  const choose = (p: Product, open = true) => {
    setPicking(false); setEditError(false); setPicks((n) => n + 1);
    if (open && !desktop && !editing) openEditor();
    if (p.id === product?.id) return; // el mismo: se queda como estaba
    setView(startView(style));
    setProduct(p); setTitle(p.name);
    const n = storePrice(p);
    setPriceText(n > 0 ? String(n) : "");
    setPhoto(productPhotos(p)[0]?.url ?? null);
  };

  // Ya se mandó a publicar: se suelta el borrador y se regresa a elegir producto
  const clearDraft = () => {
    setToPublish(null); setProduct(null); setPhoto(null); setView(startView(style)); setTitle(""); setPriceText(""); setBar(null); setPicking(false);
    setRound((n) => n + 1);
    if (!desktop) setParams({}, { replace: true });
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  };

  const colorProps: ColorProps = {
    color: cardColor === "bota" && !boot ? "negro" : cardColor, onColor: (c) => { setCardColor(c); save(COLOR_KEY, c); }, boot,
    finish, onFinish: (f) => { setFinish(f); save(FINISH_KEY, f); },
  };
  const pickStyle = (id: StoryStyle) => {
    setStyle(id);
    save(STYLE_KEY, id);
    if (id !== style) setView((v) => ({ ...v, card: startView(id).card }));
  };

  // "Editar antes" desde Publicadas: abre Crear con esa plantilla y producto, con su precio y existencia de hoy
  const [editId, setEditId] = useState<string | null>(null);
  const [editError, setEditError] = useState(false);
  const edit = (id: string, from: string | null) => { setTemplate(asTemplate(from)); setProduct(null); setPhoto(null); setEditError(false); setEditId(id); setParams(desktop ? {} : { editar: "1" }); };
  useEffect(() => {
    if (!editId) return;
    const p = products.find((x) => x.id === editId);
    if (p) { choose(p, false); setEditId(null); }
    else if (productsStatus === "ready" || productsStatus === "error") { setEditId(null); setEditError(true); }
  }, [editId, products, productsStatus]);

  const networks = (["ig", "fb"] as StoryNetwork[]).filter((n) => wanted[n] && dest && (n === "fb" || dest.igUsername));
  const missing =
    !canPublish ? "Tu usuario no tiene permiso para publicar."
    : !product ? "Elige un producto."
    : !photo ? "Este producto no tiene fotos."
    : imgError ? imgError
    : !img ? "Cargando la foto…"
    : !title.trim() ? "Escribe el texto principal."
    : isPromo && kind === "coupon" && canCoupons && !promoReady ? (promotions.error || coupons.error ? "No se pudieron cargar tus cupones." : "Cargando tus cupones…")
    : isPromo && !offer ? (kind === "coupon" ? "Ningún cupón sirve para este producto." : !parsePrice(priceText) ? "Escribe el precio." : parsePrice(direct.value) ? "El descuento debe dejar un precio menor y mayor a $0." : "Escribe el descuento.")
    : isPromo && offer?.endsAt && offer.endsAt < now ? "La promo ya terminó. Cambia la fecha."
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
    if (missing || !img || preparing) return;
    setPreparing(true);
    try {
      const full = document.createElement("canvas");
      drawStory(full, img, { ...content, view });
      setToPublish(await toJpg(full));
    }
    catch (e: any) { setImgError(e.message); }
    finally { setPreparing(false); }
  };

  // ── Bloques: los mismos en escritorio y celular ──
  const productList = (autoFocus = false, listClass?: string) => (
    <div key={round} className="space-y-2">
      {editError && !product && <p role="alert" className="text-[13px] text-amber-900 bg-amber-50 rounded-lg px-3 py-2">No encontramos el producto de esa historia. Elige uno.</p>}
      {(template === "nuevo" || isLast) && <p className="text-xs text-gray-500">{isLast ? "Primero los que tienen menos existencia." : "Primero los más nuevos."}</p>}
      <ProductList autoFocus={autoFocus} listClass={listClass}
        compare={template === "nuevo" ? newest : isLast ? fewest : undefined} filter={isLast || isSizes ? hasStock : undefined}
        empty={isLast || isSizes ? "Ningún producto activo tiene existencia." : undefined}>
        {(p) => (
          <button key={p.id} type="button" onClick={() => choose(p)} className={`w-full flex items-center gap-3 p-2 min-h-[60px] text-left hover:bg-gray-50 ${p.id === product?.id ? "bg-emerald-50" : ""}`}>
            <Thumb url={productPhotos(p)[0]?.url} alt={p.name} size={48} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-gray-900 truncate">{p.name}</span>
              {!isPrice && <span className="block text-xs text-gray-500">{isLast || isSizes ? stockLabel(p) : [added(p.createdAt), hasStock(p) ? "" : "sin existencia"].filter(Boolean).join(" · ")}</span>}
            </span>
            <span className="text-sm text-gray-600">{pesos(storePrice(p))}</span>
          </button>
        )}
      </ProductList>
    </div>
  );
  const photos = useMemo(() => (product ? productPhotos(product) : []), [product]);
  const photoStrip = product && <PhotoStrip photos={photos} selected={photo} onPick={setPhoto} />;
  const moveView = (v: PhotoView) => {
    if (v.card !== view.card) save(placeKey(style), String(Math.round(v.card)));
    setView(v);
  };
  const zoomBar = <ZoomBar view={view} onView={moveView} placed={placed} disabled={!img} />;
  const moveBar = <MoveBar view={view} onView={moveView} placed={placed} piece={piece} onPiece={setPiece} style={style} disabled={!img} />;
  const preview = (
    <>
      <StoryPreview img={img} content={content} view={view} onView={moveView} placed={placed} onPlaced={onPlaced} piece={piece} onPiece={setPiece} marked={desktop || bar === "move"} label={`Historia de ${title}`} />
      {photo && !img && !imgError && <Loader2 className="absolute top-1/3 left-1/2 -translate-x-1/2 w-7 h-7 animate-spin text-gray-500" />}
    </>
  );
  const carousel = (kind: "cards" | "circles") => (
    <TemplateCarousel kind={kind} value={template} onChange={setTemplate} img={img} contentOf={contentOf} view={thumbView} />
  );
  const textField = (
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Texto principal
        <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className="min-h-[44px] border border-gray-200 rounded-lg px-3 text-base lg:text-sm font-normal" />
      </label>
  );
  const tagField = (
    <>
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
    </>
  );
  const sizesField = !isPrice && stock && (
      <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">Tallas con existencia{stock.color ? ` en ${stock.color}` : ""}</p>
            <RefreshButton status={productsStatus} lastFetch={productsFetch} onRefresh={refreshProducts} />
          </div>
          {(template === "nuevo" || isPromo) && available.length > 0 && (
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
              <p className="text-xs text-gray-500">Toca una talla para quitarla de la imagen. No cambia tu inventario.{drawn.length < sizes.length ? " Con más de 6 salen por rango, y si falta una en medio, el rango se parte." : ""}</p>
            </>
          )}
          {stock.total <= 0 && <p className="text-[13px] text-amber-900 bg-amber-50 rounded-lg px-3 py-2">No hay existencia{stock.color ? ` en ${stock.color}` : ""} según el inventario.</p>}
          {stock.mixed && <p className="text-[13px] text-amber-900 bg-amber-50 rounded-lg px-3 py-2">Esta foto no dice de qué color es, así que se juntan las tallas de todos los colores.</p>}
        </div>
  );
  const priceField = (
    <>
      {!isPrice && (
        <label className="flex items-center gap-2.5 min-h-[44px] text-sm">
          <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} className="w-[18px] h-[18px] accent-emerald-700" />
          {isPromo ? "Mostrar el precio de antes y el de ahora" : "Mostrar el precio"}
        </label>
      )}
      {(isPromo ? kind === "direct" : withPrice) && <label className="flex flex-col gap-1.5 text-sm font-semibold max-w-[200px]">
        {isPromo ? "Precio normal" : "Precio"}
        <input value={priceText} inputMode="decimal" placeholder="Ej. 1299" onChange={(e) => setPriceText(e.target.value)} className="min-h-[44px] border border-gray-200 rounded-lg px-3 text-base lg:text-sm font-normal" />
      </label>}
    </>
  );
  const promoField = isPromo && product && (
    <PromoField kind={kind} onKind={setKind} options={options} coupon={coupon} onCoupon={setCouponId} canCoupons={canCoupons}
      status={promotions.loading || coupons.loading ? "loading" : promotions.error || coupons.error ? "error" : promoReady ? "ready" : "idle"}
      error={promotions.error ?? coupons.error} lastFetch={promoReady ? Math.min(promotions.lastFetch!, coupons.lastFetch!) : null}
      onRefresh={async () => { await Promise.all([promotions.refresh(), coupons.refresh()]); }}
      direct={direct} onDirect={setDirect} offer={offer} money={priceLabel} showUntil={showUntil} onShowUntil={setShowUntil} />
  );
  const closingFields = (
    <>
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
    </>
  );
  const destinations = (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Dónde publicar</p>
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
    </div>
  );

  const publishButton = (cls: string) => (
    <button type="button" disabled={!!missing || preparing} onClick={() => void openPublish()} className={`${cls} rounded-xl bg-emerald-700 text-white font-semibold disabled:opacity-50`}>
      Publicar ahora
    </button>
  );

  const card = (
    <div className="bg-white border border-gray-200 rounded-2xl p-6 grid grid-cols-[minmax(320px,400px)_minmax(0,1fr)] gap-8 items-start">
      <div className="space-y-4 min-w-0 sticky top-4">
        {!product || picking ? (
          <>
            <div className="flex items-center justify-between min-h-[36px]">
              <h3 className="text-sm font-semibold">{product ? "Elige otro producto" : "Elige un producto"}</h3>
              {product && <button type="button" onClick={() => setPicking(false)} className="min-h-[36px] px-2 text-sm font-semibold text-gray-600 hover:text-gray-900">Cancelar</button>}
            </div>
            {productList(picking, "max-h-[56vh]")}
          </>
        ) : (
          <>
            <button type="button" onClick={() => setPicking(true)} aria-label={`Cambiar producto: ${product.name}`} className="w-full min-h-[44px] px-3 rounded-lg border border-gray-200 flex items-center gap-2.5 text-left text-sm hover:bg-gray-50">
              <Search className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="min-w-0 flex-1 truncate font-semibold text-gray-900">{product.name}</span>
              <span className="text-[13px] font-semibold text-emerald-700">Cambiar</span>
            </button>
            {photoStrip}
            <div className="relative mx-auto w-[min(270px,34vh)] min-w-[220px] aspect-[9/16] rounded-2xl overflow-hidden bg-gray-100 border border-gray-200">{preview}</div>
            {imgError && <p role="alert" className="text-[13px] text-red-700 text-center">{imgError}</p>}
            <div className="flex flex-wrap items-start justify-center gap-x-5 gap-y-3">
            <div role="radiogroup" aria-label="Estilo" className="flex justify-center gap-2">
              {STYLES.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={style === x.id} onClick={() => pickStyle(x.id)}
                  className={`min-h-[36px] px-4 rounded-full border text-[13px] font-semibold ${style === x.id ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}>{x.label}</button>
              ))}
            </div>
            {zoomBar}
            </div>
            <ColorFields {...colorProps} />
            {moveBar}
            <p className="text-center text-xs text-gray-500">También puedes arrastrar la foto, {style === "card" ? "la tarjeta" : "el panel"} y el @ directo en la imagen.</p>
          </>
        )}
      </div>

      <div className="space-y-5 min-w-0">
        <div className="space-y-2">
          {carousel("cards")}
          <p aria-live="polite" className="text-center text-sm font-semibold text-gray-900">{templateLabel(template)}</p>
        </div>
        <fieldset disabled={!product} className="space-y-4 disabled:opacity-50">
          {textField}{tagField}{promoField}{isPromo ? <>{priceField}{sizesField}</> : <>{sizesField}{priceField}</>}{closingFields}
        </fieldset>
        <div className="border-t border-gray-100 pt-4">{destinations}</div>
        <div className="sticky bottom-0 -mx-1 px-1 py-3 bg-white border-t border-gray-100 flex items-center justify-end gap-3">
          {missing && <span className="text-sm text-gray-500 text-right">{missing}</span>}
          {publishButton("shrink-0 min-h-[44px] px-6 text-sm")}
        </div>
      </div>
    </div>
  );

  // Celular: la lista de productos; al escoger uno se abre el editor
  const mobileStart = (
    <div className="space-y-4">
      {product && (
        <button type="button" onClick={openEditor} className="w-full flex items-center gap-3 p-3 rounded-xl border border-emerald-600 bg-emerald-50 text-left">
          <span className="w-12 shrink-0 aspect-[9/16] rounded-md overflow-hidden bg-gray-100"><StoryThumb img={img} content={content} view={view} scale={0.15} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-emerald-900">Seguir con tu historia</span>
            <span className="block text-[13px] text-gray-700 truncate">{product.name} · {templateLabel(template)}</span>
          </span>
        </button>
      )}
      <section className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-semibold">{product ? "O empieza con otro producto" : "Elige un producto para tu historia"}</h3>
        {productList()}
      </section>
    </div>
  );

  return (
    <div ref={top} className="max-w-7xl mx-auto space-y-5 pb-10 scroll-mt-24">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Estudio</h2>
        <p className="text-sm text-gray-500">Arma una historia con tu producto y publícala en Instagram y Facebook.</p>
      </div>

      <div role="tablist" aria-label="Estudio" className="flex gap-6 border-b border-gray-200">
        {([["crear", "Crear"], ["publicadas", "Publicadas"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => goTo(id)}
            className={`-mb-px min-h-[44px] border-b-2 text-sm whitespace-nowrap ${tab === id ? "border-emerald-600 text-gray-900 font-semibold" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
            {label}{id === "publicadas" && !!liveCount && <span className="font-semibold text-emerald-700"> · {liveCount} en vivo</span>}
          </button>
        ))}
      </div>

      <PublishCards onSee={tab === "crear" ? () => goTo("publicadas") : undefined} />

      {tab === "publicadas" && (
        <PublishedStories destination={dest} canPublish={canPublish} now={now} onEdit={edit} onCreate={() => goTo("crear")} />
      )}

      {createSeen && <div className={tab === "crear" ? "" : "hidden"}>{desktop ? card : mobileStart}</div>}

      {editing && (
        <MobileEditor productName={product!.name} closeKey={`${picks}-${!!toPublish}`} templateName={templateLabel(template)}
          onClose={() => { setBar(null); setParams({}, { replace: true }); }} notice={imgError}
          preview={preview} carousel={carousel("circles")} bar={bar} onBar={setBar}
          bars={{ color: <MobileColorBar {...colorProps} style={style} onStyle={pickStyle} onDone={() => setBar(null)} />,
            move: <MobileMoveBar view={view} onView={moveView} placed={placed} piece={piece} onPiece={setPiece} style={style} disabled={!img} onDone={() => setBar(null)} /> }}
          sheets={{
            product: productList(false, "max-h-[40dvh]"),
            photos: photoStrip,
            promo: isPromo ? <>{promoField}{priceField}</> : undefined,
            text: <>{textField}{tagField}{!isPromo && priceField}{closingFields}</>,
            sizes: sizesField || undefined,
            publish: <>{destinations}{missing && <p className="text-sm text-gray-600">{missing}</p>}{publishButton("w-full min-h-[48px] text-[15px]")}</>,
          }} />
      )}

      {dest && (
        <PublishDialog open={!!toPublish} onClose={(sent) => (sent ? clearDraft() : setToPublish(null))} image={toPublish}
          networks={networks} destination={dest} product={product && { id: product.id, name: product.name }} price={price} template={template}
          notice={isPromo && offer ? offerNotice(offer, kind === "coupon" ? coupon?.usesLeft ?? null : null, now) : undefined} />
      )}
    </div>
  );
}
