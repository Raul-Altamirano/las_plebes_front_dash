// Catálogos genéricos (backend: FUNL-PLEBES-CATALOGS-PRODUCTS, ruta /catalogs)
export type CatalogType = "sizes" | "suppliers" | "attribute";

export const CATALOG_TYPE_LABEL: Record<CatalogType, string> = {
  sizes: "Tallas",
  suppliers: "Proveedores",
  attribute: "Característica",
};

export interface SupplierData {
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  supplies?: string | null;
  notes?: string | null;
}

export interface CatalogItem {
  id: string;
  catalogId: string;
  name: string;
  normName: string;
  /** Código para el SKU (solo tallas): "25.5" → "255", "CH" → "01" */
  code?: string | null;
  data?: SupplierData;
  order: number;
  isActive: boolean;
}

export interface Catalog {
  id: string;
  key: string;
  name: string;
  type: CatalogType;
  /** Categorías donde aplica (vacío = todas) */
  appliesTo: string[];
  isSystem: boolean;
  isActive: boolean;
  itemCount: number;
  /** Valores activos (cuando se pide con withItems) */
  items?: CatalogItem[];
}

/** Característica guardada en un producto */
export interface ProductAttribute {
  catalogId: string;
  itemId: string;
  name?: string;
  value?: string;
}

/** Igual que el backend: minúsculas, sin acentos ni espacios dobles */
export function normalizeCatalogName(name: string): string {
  return String(name ?? "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Revisa un valor nuevo contra los que ya existen en el mismo catálogo.
 * - duplicate: es el mismo (sin importar mayúsculas, acentos o espacios) → no se puede.
 * - similar: uno contiene al otro ("Piel" / "Piel genuina") → se puede, pero se avisa.
 */
export function checkCatalogValue(name: string, items: Pick<CatalogItem, "name" | "normName" | "isActive">[]) {
  const n = normalizeCatalogName(name);
  if (!n) return { duplicate: null, similar: [] as string[] };
  const duplicate = items.find((i) => (i.normName ?? normalizeCatalogName(i.name)) === n) ?? null;
  const similar = duplicate
    ? []
    : items
        .filter((i) => {
          const m = i.normName ?? normalizeCatalogName(i.name);
          return m.length >= 3 && n.length >= 3 && (m.includes(n) || n.includes(m));
        })
        .map((i) => i.name);
  return { duplicate, similar };
}
