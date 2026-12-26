// "Mi tienda": lo que captura la tienda y se ve en su página (lambda de productos, /storefront/settings).
export type PolicyKey = "envios" | "devoluciones" | "privacidad" | "terminos";
export type SocialKey = "instagram" | "facebook" | "tiktok";

export interface StoreSettings {
  tagline: string | null;
  logoUrl: string | null;
  color: string | null;
  contact: { whatsapp: string | null; email: string | null };
  social: Record<SocialKey, string | null>;
  policies: Record<PolicyKey, string | null>;
}

export interface StoreSettingsView { name: string; settings: StoreSettings; revision: number; updatedAt: string | null }

export const POLICIES: { key: PolicyKey; label: string; hint: string }[] = [
  { key: "envios", label: "Envíos", hint: "A dónde envías, cuánto tarda y cuánto cuesta." },
  { key: "devoluciones", label: "Cambios y devoluciones", hint: "En cuántos días, en qué condiciones y quién paga el envío." },
  { key: "privacidad", label: "Aviso de privacidad", hint: "Qué datos pides, para qué los usas y cómo pueden pedirte que los borres." },
  { key: "terminos", label: "Términos y condiciones", hint: "Las reglas de compra de tu tienda." },
];
export const TAGLINE_MAX = 160;
export const POLICY_MAX = 8000;

/** Blanco o negro, el que mejor se lee sobre el color. Misma regla que la página de la tienda. */
export function readableOn(hex: string): "#ffffff" | "#111111" {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0533 ? "#ffffff" : "#111111";
}
