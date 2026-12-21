// src/app/config/navigation.ts
// Una sola fuente para el menú: la usan SidebarNav (desktop) y MobileDrawerNav (móvil).
//
// Menú plano de 7 secciones + Configuración (estilo Shopify/Tiendanube):
// la red social NO es sección; es filtro dentro de Productos y Mensajes,
// y Meta (FB, IG, WA) es una sola conexión dentro de Canales.
// Los subtemas solo se despliegan en la sección donde estás.
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  UserCircle,
  MessageSquare,
  Megaphone,
  Store,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  path: string;
  label: string;
  permission?: string;
  anyPermission?: readonly string[];
  disabled?: boolean;
  /** Etiqueta chica a la derecha (p. ej. "Nuevo") */
  tag?: string;
  /** Otras rutas que también marcan este subtema (rutas viejas o pantallas hijas) */
  match?: string[];
};

export type NavSection = {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Subtemas. Con uno solo, la sección es un link directo y no se despliega. */
  items: NavItem[];
  /** Rutas que también cuentan como "estoy en esta sección" (detalle, alta, etc.) */
  alsoActive?: string[];
};

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'inicio',
    label: 'Inicio',
    icon: LayoutDashboard,
    items: [{ path: '/dashboard', label: 'Inicio' }],
  },
  {
    id: 'pedidos',
    label: 'Pedidos',
    icon: ShoppingBag,
    items: [
      { path: '/orders',   label: 'Pedidos',      permission: 'order:read' },
      { path: '/payments', label: 'Pagos',        permission: 'payments:read' },
      { path: '/rma',      label: 'Devoluciones', permission: 'rma:read' },
    ],
  },
  {
    id: 'productos',
    label: 'Productos',
    icon: Package,
    items: [
      { path: '/products',   label: 'Productos',  permission: 'product:read' },
      { path: '/planning',   label: 'Inventario', permission: 'planning:read' },
      { path: '/categories', label: 'Categorías', permission: 'category:read' },
      { path: '/catalogs',   label: 'Colores, tallas y más', permission: 'category:read', match: ['/colors'] },
    ],
  },
  {
    id: 'clientes',
    label: 'Clientes',
    icon: UserCircle,
    items: [
      { path: '/customers', label: 'Clientes', permission: 'customer:read' },
      { path: '/notes',     label: 'Notas',    permission: 'notes:read' },
    ],
  },
  {
    id: 'mensajes',
    label: 'Mensajes',
    icon: MessageSquare,
    items: [{ path: '/inbox', label: 'Mensajes', permission: 'order:read' }],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    icon: Megaphone,
    items: [
      { path: '/estudio',    label: 'Estudio',             permission: 'meta:read', tag: 'Nuevo' },
      { path: '/campanas',   label: 'Anuncios y difusión', permission: 'meta:read' },
      { path: '/descuentos', label: 'Descuentos',          anyPermission: ['promo:read', 'coupon:read'], match: ['/promotions', '/coupons'] },
    ],
  },
  {
    id: 'canales',
    label: 'Canales',
    icon: Store,
    items: [
      { path: '/canales',    label: 'Redes sociales',  permission: 'meta:read', tag: 'Nuevo' },
      { path: '/storefront', label: 'Tienda en línea', permission: 'promo:read' },
    ],
    alsoActive: ['/marketplaces'],
  },
];

/** Configuración va abajo, separada de las secciones de trabajo diario */
export const SETTINGS_SECTION: NavSection = {
  id: 'configuracion',
  label: 'Configuración',
  icon: Settings,
  items: [
    { path: '/users',    label: 'Equipo y permisos',  anyPermission: ['user:manage', 'role:manage'] },
    { path: '/coverage', label: 'Envíos y cobertura', permission: 'coverage:read' },
    { path: '/audit',    label: 'Auditoría',          permission: 'audit:read' },
  ],
};

export const ALL_SECTIONS: NavSection[] = [...NAV_SECTIONS, SETTINGS_SECTION];

export function isPathActive(current: string, path: string) {
  return current === path || current.startsWith(path + '/');
}

export function isItemActive(item: NavItem, current: string) {
  return [item.path, ...(item.match ?? [])].some((p) => isPathActive(current, p));
}

export function isSectionActive(section: NavSection, current: string) {
  return (
    section.items.some((i) => isItemActive(i, current)) ||
    (section.alsoActive ?? []).some((p) => isPathActive(current, p))
  );
}

/** Sección de la ruta actual (para desplegarla) */
export function sectionForPath(current: string): string | null {
  return ALL_SECTIONS.find((s) => isSectionActive(s, current))?.id ?? null;
}

export function canSee(
  item: NavItem,
  hasPermission: (p: string) => boolean,
  hasAnyPermission: (p: readonly string[]) => boolean,
) {
  if (item.anyPermission) return hasAnyPermission(item.anyPermission);
  if (item.permission) return hasPermission(item.permission);
  return true;
}

/** Subtemas que el usuario puede ver; la sección se oculta si no queda ninguno */
export function visibleItems(
  section: NavSection,
  hasPermission: (p: string) => boolean,
  hasAnyPermission: (p: readonly string[]) => boolean,
) {
  return section.items.filter((i) => canSee(i, hasPermission, hasAnyPermission));
}

/** A dónde lleva tocar la sección: su primer subtema habilitado */
export function sectionHref(items: NavItem[]) {
  return (items.find((i) => !i.disabled) ?? items[0])?.path ?? '/dashboard';
}
