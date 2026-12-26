// Arma la historia (producto con precio, nuevo ingreso, últimas piezas o lista de tallas) en el navegador: 1080 × 1920, JPG.
// El texto va impreso porque la API de Instagram no permite stickers.
// Lo importante queda entre TOP y BOTTOM: arriba y abajo la app encima su propia interfaz.
// Dos estilos: "card" (tarjeta sobre el fondo de la foto) y "panel" (de color hasta abajo). Color y acabado: cardColor.ts.

import { BLACK, alphaFor, inkFor, rgbOf, tintFor, type Finish, type Rgb } from "./cardColor";

export const STORY_W = 1080;
export const STORY_H = 1920;
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const MARGIN = 84;
const TOP = 250;
const BOTTOM = 1670;
/** La tarjeta puede bajar hasta dejar abajo el mismo margen que a los lados */
const CARD_DOWN = STORY_H - 44 - BOTTOM;
/** Más abajo de aquí, en algunos teléfonos la tapa la barra de responder */
export const APP_LINE = BOTTOM + 70;
const DARK = "20,16,14";

/**
 * Acomodo a mano, en px de la historia: zoom y movimiento de la foto (dx, dy),
 * cuánto sube o baja la tarjeta o el panel (card) y movimiento del @ (hx, hy). Todo en 0 = como lo pone la plantilla.
 */
export interface PhotoView { zoom: number; dx: number; dy: number; card: number; hx: number; hy: number }
export const START_VIEW: PhotoView = { zoom: 1, dx: 0, dy: 0, card: 0, hx: 0, hy: 0 };
export const MAX_ZOOM = 1.5;
export interface Rect { x: number; y: number; w: number; h: number }
/** Cómo quedó de verdad: el acomodo ya limitado y dónde está cada pieza (para poder tocarla) */
export interface Placement extends PhotoView {
  /** Hasta dónde se puede alejar: la foto completa */
  minZoom: number;
  /** La foto se estira tanto que se puede ver borrosa */
  blurry: boolean;
  cardRect: Rect; handleRect: Rect | null;
}

export type StoryStyle = "card" | "panel";
export interface StoryContent {
  title: string; price: string; style: StoryStyle;
  /** Color de la tarjeta o el panel ("#rrggbb") y su acabado */
  color?: string; finish?: Finish;
  /** Va arriba: "@tienda". null = no se muestra */
  handle: string | null;
  /** Etiqueta arriba del título: "Nuevo ingreso", "Últimas piezas" */
  tag?: { text: string; tone: "new" | "last" | "promo" } | null;
  /** Promo: precio anterior (tachado), código del cupón y vigencia */
  oldPrice?: string | null;
  code?: string | null;
  until?: string | null;
  /** Renglón arriba de las tallas: "Solo quedan en:" */
  note?: string | null;
  sizes?: string[];
  /** Tallas en grande (Lista de tallas) */
  bigSizes?: boolean;
  /**
   * Renglón de cierre: "Para comprar, responde esta historia". Va como texto y no como botón:
   * la API no permite links en historias y un botón que no se puede tocar confunde.
   */
  cta: string | null;
  view?: PhotoView;
}


const TAG_COLOR = { new: ["#f1d9a7", "#3f2703"], last: ["#f2a08f", "#46110a"], promo: ["#a9dfc6", "#04342c"] } as const;
const CHIP_GAP = 14;
const CODE_H = 78;

/** Acomoda las tallas en máximo 2 renglones; achica la letra y, si de plano no caben, dice cuántas faltan. */
function fitSizes(ctx: CanvasRenderingContext2D, sizes: string[], maxW: number, big = false) {
  const h = big ? 100 : 68, maxRows = 2;
  const fonts = big ? [56, 48, 40] : [38, 34, 30];
  const small = fonts[fonts.length - 1];
  const layout = (list: string[], font: number) => {
    ctx.font = `700 ${font}px ${FONT}`;
    const rows: { text: string; w: number }[][] = [];
    let used = Infinity;
    for (const text of list) {
      const w = Math.min(maxW, Math.max(h, ctx.measureText(text).width + (big ? 52 : 40)));
      if (used + CHIP_GAP + w > maxW) { rows.push([]); used = -CHIP_GAP; }
      rows[rows.length - 1].push({ text, w });
      used += CHIP_GAP + w;
    }
    return rows;
  };
  for (const font of fonts) {
    const rows = layout(sizes, font);
    if (rows.length <= maxRows) return { rows, font, h };
  }
  for (let n = sizes.length - 1; n > 1; n--) {
    const rows = layout([...sizes.slice(0, n), `+${sizes.length - n}`], small);
    if (rows.length <= maxRows) return { rows, font: small, h };
  }
  return { rows: layout(sizes.slice(0, 1), small), font: small, h };
}

/** Baja la foto con CORS. `reload` evita la copia en caché de los <img>, que no trae el permiso. */
export async function loadPhoto(url: string): Promise<ImageBitmap> {
  try {
    const res = await fetch(url, { mode: "cors", cache: "reload" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await createImageBitmap(await res.blob());
  } catch {
    throw new Error("No se pudo abrir la foto. Prueba con otra o desde app.xokly.com.mx (las vistas previas no tienen permiso para leer las fotos).");
  }
}

const BASE = "#e7e5e4";

/**
 * Si el borde es casi todo de un color (fondo de estudio), regresa ese color.
 * Así, si el producto o su sombra tocan la orilla, no manchan el relleno.
 */
function flatColor(img: ImageBitmap, strip: number[]): string | null {
  const c = document.createElement("canvas");
  const wide = strip[2] >= strip[3];
  c.width = wide ? 120 : 3; c.height = wide ? 3 : 120;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.fillStyle = BASE; x.fillRect(0, 0, c.width, c.height); // por si la foto es transparente
  x.drawImage(img, strip[0], strip[1], strip[2], strip[3], 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const n = d.length / 4;
  const median = [0, 1, 2].map((k) => Array.from({ length: n }, (_, i) => d[i * 4 + k]).sort((a, b) => a - b)[n >> 1]);
  let same = 0;
  for (let i = 0; i < n; i++) if (median.every((m, k) => Math.abs(d[i * 4 + k] - m) <= 10)) same++;
  return same / n >= 0.55 ? `rgb(${median.join(",")})` : null;
}

const edges = new WeakMap<ImageBitmap, (string | null)[]>();
/** Color parejo de cada orilla: arriba, abajo, izquierda y derecha */
function edgeColors(img: ImageBitmap) {
  let e = edges.get(img);
  if (!e) {
    const ex = Math.max(1, img.width * 0.02), ey = Math.max(1, img.height * 0.02);
    e = [[0, 0, img.width, ey], [0, img.height - ey, img.width, ey], [0, 0, ex, img.height], [img.width - ex, 0, ex, img.height]].map((s) => flatColor(img, s));
    edges.set(img, e);
  }
  return e;
}

const smalls = new WeakMap<ImageBitmap, HTMLCanvasElement>();
/** Copia chiquita de la foto, para los reflejos */
function smallOf(img: ImageBitmap) {
  let c = smalls.get(img);
  if (!c) {
    c = document.createElement("canvas");
    c.width = 96; c.height = Math.max(8, Math.round((96 * img.height) / img.width));
    const x = c.getContext("2d")!;
    x.imageSmoothingQuality = "high";
    x.fillStyle = BASE; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    smalls.set(img, c);
  }
  return c;
}

/**
 * Rellena un hueco junto a la foto: con su color si la orilla es pareja; si no, con su reflejo muy suavizado,
 * para que parezca que la foto sigue. `photo` es la foto ya acomodada y `to` el hueco.
 */
function fillGap(ctx: CanvasRenderingContext2D, img: ImageBitmap, side: 0 | 1 | 2 | 3, photo: Rect, to: Rect) {
  if (to.w <= 0 || to.h <= 0) return;
  const flat = edgeColors(img)[side];
  if (flat) { ctx.fillStyle = flat; ctx.fillRect(to.x, to.y, to.w, to.h); return; }
  const small = smallOf(img);
  const vertical = side < 2;
  // Qué tanto de la foto se refleja: lo mismo que mide el hueco, sin pasar de la mitad
  const part = Math.min(0.5, vertical ? to.h / photo.h : to.w / photo.w);
  const sw = vertical ? small.width : Math.max(1, small.width * part), sh = vertical ? Math.max(1, small.height * part) : small.height;
  const sx = side === 3 ? small.width - sw : 0, sy = side === 1 ? small.height - sh : 0;
  const tiny = document.createElement("canvas");
  tiny.width = vertical ? 4 : 3; tiny.height = vertical ? 3 : 4; // tan pocos puntos que no se adivina la bota
  const t = tiny.getContext("2d")!;
  t.imageSmoothingQuality = "high";
  if (vertical) { t.translate(0, tiny.height); t.scale(1, -1); } else { t.translate(tiny.width, 0); t.scale(-1, 1); }
  t.drawImage(small, sx, sy, sw, sh, 0, 0, tiny.width, tiny.height);
  ctx.imageSmoothingQuality = "high";
  // Medio punto adentro: así la orilla del reflejo no se desvanece
  ctx.drawImage(tiny, 0.5, 0.5, tiny.width - 1, tiny.height - 1, to.x, to.y, to.w, to.h);
}

const boxes = new WeakMap<ImageBitmap, Rect | null>();

/**
 * Dónde está el producto, si la foto es de fondo liso (de estudio). Así se acerca solo cuando trae mucho margen.
 * null = foto con ambiente: se usa completa.
 */
function productBox(img: ImageBitmap): Rect | null {
  if (boxes.has(img)) return boxes.get(img)!;
  const k = Math.min(1, 240 / Math.max(img.width, img.height));
  const W = Math.max(8, Math.round(img.width * k)), H = Math.max(8, Math.round(img.height * k));
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = BASE; ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const px = (x: number, y: number) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const border: number[][] = [];
  for (let x = 0; x < W; x++) border.push(px(x, 0), px(x, H - 1));
  for (let y = 1; y < H - 1; y++) border.push(px(0, y), px(W - 1, y));
  const bg = [0, 1, 2].map((n) => border.map((p) => p[n]).sort((a, b) => a - b)[border.length >> 1]);
  const far = (p: number[]) => Math.max(...bg.map((m, n) => Math.abs(p[n] - m)));
  let box: Rect | null = null;
  if (border.filter((p) => far(p) <= 14).length / border.length >= 0.75) {
    // Un renglón o columna cuenta si tiene al menos 2 puntos distintos al fondo: ignora motas sueltas
    const cols = new Array(W).fill(0), rows = new Array(H).fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (far(px(x, y)) > 26) { cols[x]++; rows[y]++; }
    const on = (n: number) => n >= 2;
    const x0 = cols.findIndex(on), y0 = rows.findIndex(on), x1 = cols.findLastIndex(on), y1 = rows.findLastIndex(on);
    // Algo muy chico o nada: mejor no adivinar
    if (x0 >= 0 && y0 >= 0 && (x1 - x0) * (y1 - y0) > W * H * 0.01) {
      const pad = Math.max(x1 - x0, y1 - y0) * 0.04;
      const x = Math.max(0, x0 - pad), y = Math.max(0, y0 - pad);
      box = { x: x / k, y: y / k, w: (Math.min(W, x1 + 1 + pad) - x) / k, h: (Math.min(H, y1 + 1 + pad) - y) / k };
    }
  }
  boxes.set(img, box);
  return box;
}

const clamp = (n: number, min: number, max: number) => Math.max(Math.min(min, max), Math.min(Math.max(min, max), n));

/**
 * La foto acomodada y lo que falta rellenado. `area` es lo libre entre el @ y el texto; `textTop`, donde empieza la tarjeta.
 * `behind`: la foto con ambiente sigue por detrás de la tarjeta (Transparente y Glass).
 */
function drawPhoto(ctx: CanvasRenderingContext2D, img: ImageBitmap, area: { y: number; h: number }, textTop: number, view: PhotoView, behind: boolean) {
  const cover = behind ? STORY_H : textTop;
  const box = productBox(img);
  const full = Math.min(STORY_W / img.width, area.h / img.height);
  // Fondo liso: el producto llena su espacio, sin estirar de más las fotos chicas.
  // Con ambiente: la foto llena todo el ancho y todo lo de arriba de la tarjeta, igual en todas las plantillas.
  const base = box
    ? Math.max(full, Math.min((STORY_W - 120) / box.w, area.h / box.h, 1.5))
    : Math.max(STORY_W / img.width, cover / img.height);
  const minZoom = box ? 1 : Math.min(1, full / base);
  const zoom = clamp(view.zoom, minZoom, MAX_ZOOM);
  const s = base * zoom;
  const w = Math.round(img.width * s), h = Math.round(img.height * s);
  const focus = box ?? { x: 0, y: 0, w: img.width, h: img.height };
  const x0 = STORY_W / 2 - (focus.x + focus.w / 2) * s;
  const y0 = (box ? area.y + area.h / 2 : cover / 2) - (focus.y + focus.h / 2) * s;
  let dx: number, dy: number;
  if (box) {
    const mx = Math.max(200, (box.w * s) / 2), my = Math.max(200, (box.h * s) / 2);
    dx = clamp(view.dx, -mx, mx); dy = clamp(view.dy, -my, my);
  } else {
    // A los lados, solo hasta donde hay foto. Hacia arriba, hasta que acabe en la tarjeta; hacia abajo, hasta el final
    dx = clamp(view.dx, 0 - x0, STORY_W - w - x0);
    dy = clamp(view.dy, Math.min(0, textTop - h) - y0, Math.max(0, STORY_H - h) - y0);
  }
  const x = Math.round(x0 + dx), y = Math.round(y0 + dy);
  const photo = { x, y, w, h };
  // Primero a los lados y luego arriba y abajo a todo lo ancho
  fillGap(ctx, img, 2, photo, { x: 0, y, w: x + 1, h });
  fillGap(ctx, img, 3, photo, { x: x + w - 1, y, w: STORY_W - x - w + 1, h });
  const left = Math.min(0, x), wide = Math.max(STORY_W, x + w) - left;
  fillGap(ctx, img, 0, photo, { x: left, y: 0, w: wide, h: y + 1 });
  fillGap(ctx, img, 1, photo, { x: left, y: y + h - 1, w: wide, h: STORY_H - y - h + 1 });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, x, y, w, h);
  return { zoom, dx, dy, minZoom, blurry: s > 1.9 };
}

/** Parte el título en máximo 2 líneas y baja la letra hasta que quepa. */
function fitTitle(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  for (let size = 76; ; size -= 4) {
    ctx.font = `700 ${size}px ${FONT}`;
    const lines: string[] = [];
    let line = "";
    for (const w of text.trim().split(/\s+/)) {
      const next = line ? `${line} ${w}` : w;
      if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = w; } else line = next;
    }
    if (line) lines.push(line);
    const fits = lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxW);
    if (fits || size <= 40) {
      const shown = lines.slice(0, 2);
      if (lines.length > 2) shown[1] += "…";
      return { size, lines: shown.map((l) => {
        if (ctx.measureText(l).width <= maxW) return l;
        while (l.length > 1 && ctx.measureText(`${l}…`).width > maxW) l = l.slice(0, -1);
        return `${l}…`;
      }) };
    }
  }
}

const SMALL = 12; // el fondo del Glass se desenfoca en chico: 1 punto = 12 px de la historia
/**
 * Lo que ya está dibujado en ese pedazo, en chico. Con `blur` va desenfocado (tres pasadas de promedio, parecido a un
 * desenfoque gaussiano). A mano porque Safari no tiene `ctx.filter`.
 */
function backdrop(canvas: HTMLCanvasElement, scale: number, r: Rect, blur: boolean) {
  const w = Math.max(2, Math.ceil(r.w / SMALL)), h = Math.max(2, Math.ceil(r.h / SMALL));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, r.x * scale, r.y * scale, r.w * scale, r.h * scale, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h), d = data.data;
  if (blur) {
    const R = 4;
    const pass = (n: number, lines: number, step: number, jump: number) => {
      const line = new Float32Array(n);
      for (let l = 0; l < lines; l++) for (let k = 0; k < 3; k++) {
        const at = l * jump + k;
        for (let i = 0; i < n; i++) line[i] = d[at + i * step];
        for (let i = 0; i < n; i++) {
          let sum = 0;
          for (let j = -R; j <= R; j++) sum += line[Math.max(0, Math.min(n - 1, i + j))];
          d[at + i * step] = sum / (2 * R + 1);
        }
      }
    };
    for (let i = 0; i < 3; i++) { pass(w, h, 4, w * 4); pass(h, w, w * 4, 4); }
    for (let i = 0; i < d.length; i += 4) { // un poco más de color, como el vidrio
      const gray = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      for (let k = 0; k < 3; k++) d[i + k] = gray + (d[i + k] - gray) * 1.3;
    }
  }
  const tones: Rgb[] = [];
  for (let i = 0; i < d.length; i += 4) tones.push([d[i], d[i + 1], d[i + 2]]);
  return { canvas: c, tones, w, h,
    /** Lo pinta; `fade` = px de arriba en que aparece poco a poco */
    paint(to: CanvasRenderingContext2D, x: number, y: number, fade = 0) {
      for (let row = 0; fade && row < h; row++) {
        const a = Math.min(1, ((row + 0.5) * SMALL) / fade) * 255;
        for (let i = row * w * 4 + 3; i < (row + 1) * w * 4; i += 4) d[i] = a;
      }
      ctx.putImageData(data, 0, 0);
      to.imageSmoothingQuality = "high";
      to.drawImage(c, 0.5, 0.5, w - 1, h - 1, x, y, r.w, r.h);
    } };
}

/** `scale` < 1 dibuja una miniatura con el mismo acomodo. */
export function drawStory(canvas: HTMLCanvasElement, img: ImageBitmap | null, c: StoryContent, scale = 1): Placement {
  canvas.width = Math.round(STORY_W * scale); canvas.height = Math.round(STORY_H * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.fillStyle = BASE;
  ctx.fillRect(0, 0, STORY_W, STORY_H);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const maxW = STORY_W - MARGIN * 2;

  // 1. Acomodo de abajo hacia arriba: cierre, precio, tallas, título y etiqueta
  const ctaY = BOTTOM - (c.style === "card" ? 52 : 0);
  // Promo: vigencia y código van entre el precio y el cierre
  const untilY = ctaY - (c.cta ? 108 : 0);
  const codeTop = (c.until ? untilY - 54 : untilY + 4) - CODE_H;
  const priceY = c.code ? codeTop - 34 : c.until ? untilY - 66 : untilY;
  let y = priceY - (c.price ? 118 : 0); // línea base de lo que sigue
  const chips = c.sizes?.length ? fitSizes(ctx, c.sizes, maxW, c.bigSizes) : null;
  const chipsH = chips ? chips.rows.length * chips.h + (chips.rows.length - 1) * CHIP_GAP : 0;
  const chipsTop = y - 8 - chipsH;
  if (chips) y = chipsTop - 26;
  const noteY = y;
  if (c.note) y -= 68;
  const titleY = y;
  const title = c.title.trim() ? fitTitle(ctx, c.title, maxW) : null;
  const textTop = title
    ? titleY - (title.lines.length - 1) * title.size * 1.12 - title.size * 0.76
    : priceY - 80;
  const tagTop = textTop - 28 - 64;
  const darkTop = Math.round((c.tag ? tagTop : textTop) - (c.style === "card" ? 52 : 24));

  // La tarjeta o el panel, con todo su texto, sube o baja
  const isCard = c.style === "card";
  const card = clamp((c.view ?? START_VIEW).card, TOP - darkTop, isCard ? CARD_DOWN : 70);
  const down = isCard ? Math.max(0, card) : 0; // al bajar la tarjeta, la foto crece con ella

  // 2. Foto: ocupa lo que dejan libre el @ y el texto
  const photoY = c.handle ? TOP + 84 : TOP;
  const view = c.view ?? START_VIEW;
  const finish = c.finish ?? "solid", hex = c.color ?? BLACK, solid = rgbOf(hex), bg = finish === "solid" ? solid : tintFor(solid), ink = inkFor(bg);
  const photo = !img ? { zoom: 1, dx: 0, dy: 0, minZoom: 1, blurry: false } : drawPhoto(ctx, img, { y: photoY, h: (isCard ? darkTop + down - 20 : darkTop - 70) - photoY }, isCard ? darkTop + down : darkTop - 90, view, finish !== "solid");

  ctx.save();
  ctx.translate(0, card);

  // 3. Fondo de color para que el texto se lea sobre cualquier foto
  const area: Rect = isCard ? { x: 44, y: darkTop, w: STORY_W - 88, h: BOTTOM - darkTop } : { x: 0, y: darkTop - 180, w: STORY_W, h: STORY_H - darkTop - card + 180 };
  const back = finish === "solid" ? null : backdrop(canvas, scale, { ...area, y: area.y + card }, finish === "glass");
  // En el panel, lo que importa para leer empieza donde acaba el difuminado y termina con el texto
  const row = (px: number) => Math.round(px / SMALL) * (back?.w ?? 0);
  const alpha = back ? alphaFor(finish as "clear" | "glass", bg, (isCard ? back.tones : back.tones.slice(row(180), row(180 + BOTTOM - darkTop + 40))).filter((_, i) => i % 7 === 0))
    : hex === BLACK ? (isCard ? 0.92 : 0.94) : 1;
  const paint = `rgba(${bg.join(",")},`;
  if (isCard) {
    ctx.save();
    ctx.beginPath(); ctx.roundRect(area.x, area.y, area.w, area.h, 44); ctx.clip();
    if (finish === "glass") back!.paint(ctx, area.x, area.y);
    ctx.fillStyle = `${paint}${alpha})`;
    ctx.fillRect(area.x, area.y, area.w, area.h);
    ctx.restore();
    if (finish === "glass") { // orilla del vidrio
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(area.x + 1.5, area.y + 1.5, area.w - 3, area.h - 3, 42.5); ctx.stroke();
    }
  } else {
    if (finish === "glass") back!.paint(ctx, area.x, area.y, 180);
    const g = ctx.createLinearGradient(0, darkTop - 180, 0, darkTop);
    g.addColorStop(0, `${paint}0)`);
    g.addColorStop(1, `${paint}${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, darkTop - 180, STORY_W, STORY_H - darkTop + 180 + Math.abs(card));
  }

  // 4. Textos. En Transparente llevan sombra para leerse sobre la foto
  const shadow = (on: boolean) => {
    ctx.shadowColor = !on || finish !== "clear" ? "transparent" : ink.main === "#ffffff" ? "rgba(0,0,0,0.75)" : "rgba(255,250,240,0.8)";
    ctx.shadowBlur = 16 * scale; ctx.shadowOffsetY = 2 * scale;
  };
  shadow(true);
  if (title) {
    ctx.font = `700 ${title.size}px ${FONT}`;
    ctx.fillStyle = ink.title;
    [...title.lines].reverse().forEach((l, i) => ctx.fillText(l, MARGIN, titleY - i * title.size * 1.12));
  }
  if (c.tag) {
    const [bg, fg] = TAG_COLOR[c.tag.tone];
    shadow(false);
    ctx.font = `800 36px ${FONT}`;
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(MARGIN, tagTop, ctx.measureText(c.tag.text).width + 48, 64, 14); ctx.fill();
    ctx.fillStyle = fg;
    ctx.fillText(c.tag.text, MARGIN + 24, tagTop + 45);
    shadow(true);
  }
  if (c.note) {
    ctx.font = `500 38px ${FONT}`;
    ctx.fillStyle = ink.soft;
    ctx.fillText(c.note, MARGIN, noteY, maxW);
  }
  if (chips) {
    ctx.font = `700 ${chips.font}px ${FONT}`;
    ctx.strokeStyle = ink.faint; ctx.lineWidth = 3;
    ctx.fillStyle = ink.main;
    ctx.textAlign = "center";
    chips.rows.forEach((row, r) => {
      let x = MARGIN;
      const top = chipsTop + r * (chips.h + CHIP_GAP);
      for (const { text, w } of row) {
        ctx.beginPath(); ctx.roundRect(x + 1.5, top + 1.5, w - 3, chips.h - 3, 12); ctx.stroke();
        ctx.fillText(text, x + w / 2, top + chips.h / 2 + chips.font * 0.36, w - 16);
        x += w + CHIP_GAP;
      }
    });
    ctx.textAlign = "left";
  }
  if (c.price) {
    let size = 104, w = 0, oldW = 0;
    for (; ; size -= 4) {
      ctx.font = `800 ${size}px ${FONT}`; w = ctx.measureText(c.price).width;
      ctx.font = `500 ${size * 0.48}px ${FONT}`; oldW = c.oldPrice ? ctx.measureText(c.oldPrice).width : 0;
      if (!oldW || w + 30 + oldW <= maxW || size <= 64) break;
    }
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.fillStyle = ink.main;
    ctx.fillText(c.price, MARGIN, priceY, maxW);
    if (c.oldPrice) {
      const x = MARGIN + w + 30;
      ctx.font = `500 ${size * 0.48}px ${FONT}`;
      ctx.fillStyle = finish === "clear" ? ink.soft : ink.faint;
      ctx.fillText(c.oldPrice, x, priceY);
      ctx.fillRect(x - 6, priceY - size * 0.18, oldW + 12, 5);
    }
  }
  if (c.code) {
    ctx.font = `500 38px ${FONT}`;
    ctx.fillStyle = ink.soft;
    ctx.fillText("Con el código", MARGIN, codeTop + CODE_H / 2 + 13);
    const x = MARGIN + ctx.measureText("Con el código").width + 26, room = STORY_W - MARGIN - x;
    let size = 46;
    do ctx.font = `800 ${size}px ${FONT}`; while (ctx.measureText(c.code).width > room - 48 && (size -= 2) > 20);
    const w = Math.min(room, ctx.measureText(c.code).width + 48);
    ctx.strokeStyle = ink.dash; ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.roundRect(x, codeTop + 2, w, CODE_H - 4, 14); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ink.main;
    ctx.fillText(c.code, x + 24, codeTop + CODE_H / 2 + size * 0.36, w - 40);
  }
  if (c.until) {
    ctx.font = `500 38px ${FONT}`;
    ctx.fillStyle = ink.soft;
    ctx.fillText(c.until, MARGIN, untilY, maxW);
  }
  if (c.cta) {
    let size = 42;
    do ctx.font = `600 ${size}px ${FONT}`; while (ctx.measureText(c.cta).width > maxW && (size -= 2) > 26);
    ctx.fillStyle = ink.line;
    ctx.fillRect(MARGIN, ctaY - 72, maxW, 2);
    ctx.fillStyle = ink.title;
    ctx.fillText(c.cta, MARGIN, ctaY, maxW);
  }
  ctx.restore();

  // 5. El @, encima de todo
  let hx = 0, hy = 0, handleRect: Rect | null = null;
  if (c.handle) {
    let size = 38;
    do ctx.font = `700 ${size}px ${FONT}`; while (ctx.measureText(c.handle).width > maxW - 64 && (size -= 2) > 20);
    const w = Math.min(maxW, ctx.measureText(c.handle).width + 64);
    hx = clamp(view.hx, 44 - MARGIN, STORY_W - 44 - w - MARGIN);
    hy = clamp(view.hy, 0, BOTTOM - 68 - TOP);
    const x = MARGIN + hx, y = TOP + hy;
    ctx.fillStyle = `rgba(${DARK},0.78)`;
    ctx.beginPath(); ctx.roundRect(x, y, w, 68, 34); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(c.handle, x + 32, y + 47, maxW - 64);
    handleRect = { x, y, w, h: 68 };
  }
  const top = darkTop + card;
  const cardRect = c.style === "card" ? { x: 44, y: top, w: STORY_W - 88, h: BOTTOM - darkTop } : { x: 0, y: top, w: STORY_W, h: STORY_H - top };
  return { ...photo, card, hx, hy, cardRect, handleRect };
}

export const toJpg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error("No se pudo preparar la imagen."))), "image/jpeg", 0.92));
