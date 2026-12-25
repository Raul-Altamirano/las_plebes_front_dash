// Color y acabado de la tarjeta o el panel. La letra se elige clara u oscura según el fondo.
export type Finish = "solid" | "clear" | "glass";
export const FINISHES: { id: Finish; label: string }[] = [{ id: "solid", label: "Sólido" }, { id: "clear", label: "Transparente" }, { id: "glass", label: "Glass" }];

export type CardColor = "negro" | "crema" | "cafe" | "vino" | "bota";
export const BLACK = "#14100e";
/** Pocos a propósito. "bota" toma el color del catálogo que tiene la foto elegida */
export const CARD_COLORS: { id: Exclude<CardColor, "bota">; label: string; hex: string }[] = [
  { id: "negro", label: "Negro", hex: BLACK }, { id: "crema", label: "Crema", hex: "#f4eadb" },
  { id: "cafe", label: "Café", hex: "#542a1e" }, { id: "vino", label: "Vino", hex: "#5a1426" },
];

export type Rgb = [number, number, number];
export const rgbOf = (hex: string): Rgb => {
  const h = hex.slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
};
/** "#ABC", "aabbcc" → "#aabbcc"; lo que no sea un color, null */
export function cleanHex(s: string | null | undefined): string | null {
  const h = (s ?? "").trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(h)) return `#${[...h].map((c) => c + c).join("")}`;
  return /^[0-9a-f]{6}$/.test(h) ? `#${h}` : null;
}

const light = (c: Rgb) => {
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => { const x = light(a), y = light(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const ON_DARK = { main: "#ffffff", title: "#ece7e2", soft: "#d8cfc7", faint: "#cfc4bb", line: "rgba(255,255,255,0.22)", dash: "#a9dfc6" };
const ON_LIGHT = { main: "#21130b", title: "#2a1a10", soft: "#3f2c20", faint: "#5b4638", line: "rgba(42,26,16,0.25)", dash: "#2a1a10" };
/** Colores de la letra sobre ese fondo */
export const inkFor = (bg: Rgb) => (contrast(bg, rgbOf(ON_DARK.soft)) >= contrast(bg, rgbOf(ON_LIGHT.soft)) ? ON_DARK : ON_LIGHT);

/** Para Transparente y Glass: un tono medio se oscurece (o aclara) un poco; si no, habría que taparlo casi todo para leer */
export function tintFor(bg: Rgb): Rgb {
  const ink = inkFor(bg), text = rgbOf(ink.soft), to = ink === ON_DARK ? 0 : 255;
  let c = bg;
  for (let i = 0; i < 12 && contrast(c, text) < 8; i++) c = c.map((v) => Math.round(v + (to - v) * 0.1)) as Rgb;
  return c;
}

/** Qué tanto color lleva encima de la foto cada acabado (del boceto que aprobó Raúl) */
const START_ALPHA = { dark: { clear: 0.35, glass: 0.38 }, light: { clear: 0.5, glass: 0.55 } };
/**
 * Con cuánto color se tapa la foto: el del acabado, o más si la letra no se leería sobre lo que hay detrás.
 * `behind` son los tonos de la foto en ese pedazo. Transparente pide menos porque su letra lleva sombra.
 */
export function alphaFor(finish: Exclude<Finish, "solid">, bg: Rgb, behind: Rgb[]) {
  const ink = inkFor(bg), text = rgbOf(ink.soft);
  let a = START_ALPHA[ink === ON_DARK ? "dark" : "light"][finish];
  const [min, spare] = finish === "clear" ? [3, 0.3] : [4.5, 0.05];
  const reads = () => {
    const bad = behind.filter((p) => contrast(p.map((v, i) => bg[i] * a + v * (1 - a)) as Rgb, text) < min).length;
    return bad <= behind.length * spare;
  };
  while (a < 0.94 && !reads()) a += 0.04;
  return Math.min(a, 0.94);
}
