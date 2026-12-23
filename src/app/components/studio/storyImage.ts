// Arma la historia (producto con precio, nuevo ingreso, últimas piezas o lista de tallas) en el navegador: 1080 × 1920, JPG.
// El texto va impreso porque la API de Instagram no permite stickers.
// Lo importante queda entre TOP y BOTTOM: arriba y abajo la app encima su propia interfaz.
// Dos estilos: "card" (tarjeta sobre el fondo de la foto) y "panel" (oscuro hasta abajo).

export const STORY_W = 1080;
export const STORY_H = 1920;
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const MARGIN = 84;
const TOP = 250;
const BOTTOM = 1670;
const DARK = "20,16,14";

export type StoryStyle = "card" | "panel";
export interface StoryContent {
  title: string; price: string; style: StoryStyle;
  /** Va arriba: "@tienda". null = no se muestra */
  handle: string | null;
  /** Etiqueta arriba del título: "Nuevo ingreso", "Últimas piezas" */
  tag?: { text: string; tone: "new" | "last" } | null;
  /** Renglón arriba de las tallas: "Solo quedan en:" */
  note?: string | null;
  sizes?: StorySize[];
  /** Tallas en grande (Lista de tallas) */
  bigSizes?: boolean;
  /**
   * Renglón de cierre: "Para comprar, responde esta historia". Va como texto y no como botón:
   * la API no permite links en historias y un botón que no se puede tocar confunde.
   */
  cta: string | null;
}
/** off = agotada: sale tachada */
export interface StorySize { text: string; off?: boolean }

const TAG_COLOR = { new: ["#f1d9a7", "#3f2703"], last: ["#f2a08f", "#46110a"] } as const;
const CHIP_GAP = 14;

/** Acomoda las tallas en máximo 2 renglones (3 si van en grande); achica la letra y, si de plano no caben, dice cuántas faltan. */
function fitSizes(ctx: CanvasRenderingContext2D, sizes: StorySize[], maxW: number, big = false) {
  const h = big ? 100 : 68, maxRows = big ? 3 : 2;
  const fonts = big ? [56, 48, 40] : [38, 34, 30];
  const small = fonts[fonts.length - 1];
  const layout = (list: StorySize[], font: number) => {
    ctx.font = `700 ${font}px ${FONT}`;
    const rows: (StorySize & { w: number })[][] = [];
    let used = Infinity;
    for (const size of list) {
      const w = Math.min(maxW, Math.max(h, ctx.measureText(size.text).width + (big ? 52 : 40)));
      if (used + CHIP_GAP + w > maxW) { rows.push([]); used = -CHIP_GAP; }
      rows[rows.length - 1].push({ ...size, w });
      used += CHIP_GAP + w;
    }
    return rows;
  };
  for (const font of fonts) {
    const rows = layout(sizes, font);
    if (rows.length <= maxRows) return { rows, font, h };
  }
  for (let n = sizes.length - 1; n > 1; n--) {
    const rows = layout([...sizes.slice(0, n), { text: `+${sizes.length - n}` }], small);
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

/** Rellena un hueco con el color del borde de la foto (strip: x, y, ancho, alto): parejo si se puede, si no suavizado. */
function extendEdge(ctx: CanvasRenderingContext2D, img: ImageBitmap, strip: number[], cols: number, rows: number, to: number[]) {
  if (to[2] <= 0 || to[3] <= 0) return;
  const flat = flatColor(img, strip);
  if (flat) { ctx.fillStyle = flat; ctx.fillRect(to[0], to[1], to[2], to[3]); return; }
  const tiny = document.createElement("canvas");
  tiny.width = cols; tiny.height = rows;
  const t = tiny.getContext("2d")!;
  t.imageSmoothingQuality = "high";
  t.drawImage(img, strip[0], strip[1], strip[2], strip[3], 0, 0, cols, rows);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tiny, to[0], to[1], to[2], to[3]);
}

/** La foto completa, sin recortar, y su fondo extendido hasta llenar la historia. */
function drawPhoto(ctx: CanvasRenderingContext2D, img: ImageBitmap, area: { y: number; h: number }) {
  const s = Math.min(STORY_W / img.width, area.h / img.height);
  const w = Math.round(img.width * s), h = Math.round(img.height * s);
  const x = Math.round((STORY_W - w) / 2), y = Math.round(area.y + (area.h - h) / 2);
  const ex = Math.max(1, img.width * 0.02), ey = Math.max(1, img.height * 0.02);
  // Arriba y abajo a todo lo ancho; a los lados solo si la foto es angosta
  extendEdge(ctx, img, [0, 0, img.width, ey], 4, 1, [0, 0, STORY_W, y + 1]);
  extendEdge(ctx, img, [0, img.height - ey, img.width, ey], 4, 1, [0, y + h - 1, STORY_W, STORY_H - y - h + 1]);
  extendEdge(ctx, img, [0, 0, ex, img.height], 1, 6, [0, y, x + 1, h]);
  extendEdge(ctx, img, [img.width - ex, 0, ex, img.height], 1, 6, [x + w - 1, y, STORY_W - x - w + 1, h]);
  ctx.drawImage(img, x, y, w, h);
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

/** `scale` < 1 dibuja una miniatura con el mismo acomodo. */
export function drawStory(canvas: HTMLCanvasElement, img: ImageBitmap | null, c: StoryContent, scale = 1) {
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
  const priceY = ctaY - (c.cta ? 108 : 0);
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

  // 2. Foto: ocupa lo que dejan libre el @ y el texto
  const photoY = c.handle ? TOP + 84 : TOP;
  if (img) drawPhoto(ctx, img, { y: photoY, h: (c.style === "card" ? darkTop - 20 : darkTop - 70) - photoY });

  // 3. Fondo oscuro para que el texto se lea sobre cualquier foto
  if (c.style === "card") {
    ctx.fillStyle = `rgba(${DARK},0.92)`;
    ctx.beginPath(); ctx.roundRect(44, darkTop, STORY_W - 88, BOTTOM - darkTop, 44); ctx.fill();
  } else {
    const g = ctx.createLinearGradient(0, darkTop - 180, 0, darkTop);
    g.addColorStop(0, `rgba(${DARK},0)`);
    g.addColorStop(1, `rgba(${DARK},0.94)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, darkTop - 180, STORY_W, STORY_H - darkTop + 180);
  }

  // 4. Textos
  if (c.handle) {
    let size = 38;
    do ctx.font = `700 ${size}px ${FONT}`; while (ctx.measureText(c.handle).width > maxW - 64 && (size -= 2) > 20);
    const w = Math.min(maxW, ctx.measureText(c.handle).width + 64);
    ctx.fillStyle = `rgba(${DARK},0.78)`;
    ctx.beginPath(); ctx.roundRect(MARGIN, TOP, w, 68, 34); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(c.handle, MARGIN + 32, TOP + 47, maxW - 64);
  }
  if (title) {
    ctx.font = `700 ${title.size}px ${FONT}`;
    ctx.fillStyle = "#ece7e2";
    [...title.lines].reverse().forEach((l, i) => ctx.fillText(l, MARGIN, titleY - i * title.size * 1.12));
  }
  if (c.tag) {
    const [bg, fg] = TAG_COLOR[c.tag.tone];
    ctx.font = `800 36px ${FONT}`;
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(MARGIN, tagTop, ctx.measureText(c.tag.text).width + 48, 64, 14); ctx.fill();
    ctx.fillStyle = fg;
    ctx.fillText(c.tag.text, MARGIN + 24, tagTop + 45);
  }
  if (c.note) {
    ctx.font = `500 38px ${FONT}`;
    ctx.fillStyle = "#d8cfc7";
    ctx.fillText(c.note, MARGIN, noteY, maxW);
  }
  if (chips) {
    ctx.font = `700 ${chips.font}px ${FONT}`;
    ctx.textAlign = "center";
    chips.rows.forEach((row, r) => {
      let x = MARGIN;
      const top = chipsTop + r * (chips.h + CHIP_GAP);
      for (const { text, w, off } of row) {
        ctx.strokeStyle = off ? "#6b615a" : "#cfc4bb"; ctx.lineWidth = 3;
        ctx.fillStyle = off ? "#8f857d" : "#ffffff";
        ctx.beginPath(); ctx.roundRect(x + 1.5, top + 1.5, w - 3, chips.h - 3, 12); ctx.stroke();
        ctx.fillText(text, x + w / 2, top + chips.h / 2 + chips.font * 0.36, w - 16);
        if (off) {
          ctx.strokeStyle = "#b3a79e"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(x + 14, top + chips.h - 14); ctx.lineTo(x + w - 14, top + 14); ctx.stroke();
        }
        x += w + CHIP_GAP;
      }
    });
    ctx.textAlign = "left";
  }
  if (c.price) {
    ctx.font = `800 104px ${FONT}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(c.price, MARGIN, priceY, maxW);
  }
  if (c.cta) {
    let size = 42;
    do ctx.font = `600 ${size}px ${FONT}`; while (ctx.measureText(c.cta).width > maxW && (size -= 2) > 26);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(MARGIN, ctaY - 72, maxW, 2);
    ctx.fillStyle = "#f3ece5";
    ctx.fillText(c.cta, MARGIN, ctaY, maxW);
  }
}

export const toJpg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error("No se pudo preparar la imagen."))), "image/jpeg", 0.92));
