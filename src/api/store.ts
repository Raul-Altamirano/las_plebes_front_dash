// src/api/store.ts
// La tienda en la que está la sesión. La dice el servidor al iniciar sesión.
export type Store = { tenantId: string; name: string };

const LS_STORE = "store";
const LS_TENANT = "tenantId"; // lo lee http.ts para X-Tenant-Id
/** Llaves de la sesión: nunca se guardan con los datos de una tienda */
const SESSION_KEYS = new Set([LS_STORE, LS_TENANT, "accessToken", "authUser", "currentUserId"]);

// Las sesiones abiertas antes de tener varias tiendas eran todas de Las Plebes
const FIRST_STORE: Store = { tenantId: "lasplebes", name: "Las Plebes" };

export function getStore(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(LS_STORE) ?? "null");
    if (s?.tenantId) return s;
  } catch { /* dato dañado: se usa la de siempre */ }
  return FIRST_STORE;
}

/**
 * Cambia de tienda. Varias secciones (notas, clientes, auditoría…) todavía guardan en el navegador:
 * lo de la tienda anterior se aparta y se trae lo de la nueva, para que no se mezclen.
 * Devuelve true si era otra tienda.
 */
export function setStore(next: Store): boolean {
  const prev = getStore();
  const changed = prev.tenantId !== next.tenantId;
  if (changed) {
    const keys = Object.keys(localStorage).filter((k) => !SESSION_KEYS.has(k));
    const mine = `tienda:${next.tenantId}:`;
    for (const k of keys) {
      if (k.startsWith("tienda:")) continue;
      const v = localStorage.getItem(k)!;
      localStorage.removeItem(k);
      // Las cachés del servidor se vuelven a pedir
      if (!k.startsWith("cache:")) localStorage.setItem(`tienda:${prev.tenantId}:${k}`, v);
    }
    for (const k of keys) {
      if (!k.startsWith(mine)) continue;
      const v = localStorage.getItem(k)!;
      localStorage.removeItem(k);
      localStorage.setItem(k.slice(mine.length), v);
    }
  }
  localStorage.setItem(LS_STORE, JSON.stringify(next));
  localStorage.setItem(LS_TENANT, next.tenantId);
  return changed;
}

/** Prefijo de los SKU nuevos, con la misma regla que la lambda de productos ("Las Plebes" → LP, "Zapatos" → ZAP) */
export function getSkuPrefix(): string {
  const words = getStore().name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().match(/[A-Z]+/g) ?? [];
  const code = words.length > 1 ? words.map((w) => w[0]).join("").slice(0, 4) : (words[0] ?? "").slice(0, 3);
  return code.length >= 2 ? code : "SKU";
}
