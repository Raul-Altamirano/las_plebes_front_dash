// Vigencia de promociones y cupones: días completos en hora de México (sin horario de verano desde 2022).
const MX = "America/Mexico_City";

/** El día elegido, desde las 12:00 a.m. */
export const startOfDayMx = (day: string) => new Date(`${day}T00:00:00-06:00`).toISOString();
/** El día elegido completo, hasta las 11:59 p.m. */
export const endOfDayMx = (day: string) => new Date(`${day}T23:59:59-06:00`).toISOString();

/**
 * Fecha guardada → día para el formulario (AAAA-MM-DD).
 * Antes se guardaba a las 00:00 UTC, que en México es el día anterior: en esas se respeta el día que se había elegido.
 */
export function dayForInput(iso?: string | null): string {
  if (!iso) return "";
  if (/T00:00:00(\.0+)?(Z|\+00:00)$/.test(iso)) return iso.slice(0, 10);
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-CA", { timeZone: MX });
}
