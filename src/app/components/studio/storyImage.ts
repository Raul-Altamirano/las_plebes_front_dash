// Arma la historia "Producto con precio" en el navegador: 1080 × 1920, JPG.
// El texto va impreso porque la API de Instagram no permite stickers.
// Lo importante queda entre y=250 y y=1580: arriba y abajo la app encima su propia interfaz.

export const STORY_W = 1080;
export const STORY_H = 1920;
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const MARGIN = 84;
const PHOTO = { y: 230, h: 960 };

export interface StoryContent { title: string; price: string; whatsapp: boolean }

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

/** Rellena un hueco con el color del borde de la foto (strip: x, y, ancho, alto), suavizado. */
function extendEdge(ctx: CanvasRenderingContext2D, img: ImageBitmap, strip: number[], cols: number, rows: number, to: number[]) {
  if (to[2] <= 0 || to[3] <= 0) return;
  const tiny = document.createElement("canvas");
  tiny.width = cols; tiny.height = rows;
  const t = tiny.getContext("2d")!;
  t.imageSmoothingQuality = "high";
  t.drawImage(img, strip[0], strip[1], strip[2], strip[3], 0, 0, cols, rows);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tiny, to[0], to[1], to[2], to[3]);
}

/** La foto completa, sin recortar, y su fondo extendido hasta llenar la historia. */
function drawPhoto(ctx: CanvasRenderingContext2D, img: ImageBitmap) {
  const s = Math.min(STORY_W / img.width, PHOTO.h / img.height);
  const w = Math.round(img.width * s), h = Math.round(img.height * s);
  const x = Math.round((STORY_W - w) / 2), y = Math.round(PHOTO.y + (PHOTO.h - h) / 2);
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

export function drawStory(canvas: HTMLCanvasElement, img: ImageBitmap | null, c: StoryContent) {
  canvas.width = STORY_W; canvas.height = STORY_H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#e7e5e4";
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  if (img) drawPhoto(ctx, img);

  // Panel oscuro para que el texto se lea sobre cualquier foto
  const g = ctx.createLinearGradient(0, 1090, 0, 1290);
  g.addColorStop(0, "rgba(20,16,14,0)");
  g.addColorStop(1, "rgba(20,16,14,0.94)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 1090, STORY_W, 200);
  ctx.fillStyle = "rgba(20,16,14,0.94)";
  ctx.fillRect(0, 1290, STORY_W, STORY_H - 1290);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const maxW = STORY_W - MARGIN * 2;

  // De abajo hacia arriba: botón, precio, título
  let y = 1580;
  if (c.whatsapp) {
    ctx.font = `700 42px ${FONT}`;
    const label = "Pídelo por WhatsApp";
    const w = ctx.measureText(label).width + 88;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.roundRect(MARGIN, y - 92, w, 92, 46); ctx.fill();
    ctx.fillStyle = "#171412";
    ctx.fillText(label, MARGIN + 44, y - 31);
    y -= 92 + 44;
  }
  if (c.price) {
    ctx.font = `800 104px ${FONT}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(c.price, MARGIN, y, maxW);
    y -= 104 + 14;
  }
  if (c.title.trim()) {
    const t = fitTitle(ctx, c.title, maxW);
    ctx.font = `700 ${t.size}px ${FONT}`;
    ctx.fillStyle = "#ece7e2";
    [...t.lines].reverse().forEach((l, i) => ctx.fillText(l, MARGIN, y - i * t.size * 1.12));
  }
}

export const toJpg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error("No se pudo preparar la imagen."))), "image/jpeg", 0.92));
