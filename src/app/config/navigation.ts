// src/app/config/navigation.ts
// Una sola fuente para el menú: la usan SidebarNav (desktop) y MobileDrawerNav (móvil).
// Antes cada uno tenía su propia lista y el de móvil ya no traía Marketplaces, Pagos, Inbox ni Notas.
import {
  LayoutDashboard,
  Package,
  Tags,
  Palette,
  Percent,
  Ticket,
  ShoppingCart,
  UserCircle,
  Users,
  Settings,
  FileText,
  RefreshCw,
  MapPin,
  MessageSquare,
  StickyNote,
  CreditCard,
  Layers,
  ClipboardList,
  Store,
  Share2,
  Megaphone,
  Wallet,
  Boxes,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  path: string;
  label: string;
  icon: LucideIcon;
  permission?: string;
  anyPermission?: readonly string[];
  disabled?: boolean;
  /** Etiqueta chica a la derecha (p. ej. "Nuevo") */
  tag?: string;
};

export type NavGroup = {
  id: string;
  label: string;
  icon: LucideIcon;
  items: NavItem[];
};

/** Inicio va suelto arriba, fuera de los grupos */
export const HOME_ITEM: NavItem = {
  path: '/dashboard',
  label: 'Inicio',
  icon: LayoutDashboard,
};

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'ventas',
    label: 'Ventas',
    icon: Wallet,
    items: [
      { path: '/orders',    label: 'Pedidos',              icon: ShoppingCart, permission: 'order:read' },
      { path: '/payments',  label: 'Pagos',                icon: CreditCard,   permission: 'payments:read' },
      { path: '/customers', label: 'Clientes',             icon: UserCircle,   permission: 'customer:read' },
      { path: '/rma',       label: 'Cambios/Devoluciones', icon: RefreshCw,    permission: 'rma:read' },
      { path: '/coverage',  label: 'Cobertura',            icon: MapPin,       permission: 'coverage:read' },
    ],
  },
  {
    id: 'catalogo',
    label: 'Catálogo',
    icon: Boxes,
    items: [
      { path: '/products',   label: 'Productos',    icon: Package,       permission: 'product:read' },
      { path: '/categories', label: 'Categorías',   icon: Tags,          permission: 'category:read' },
      { path: '/colors',     label: 'Colores',      icon: Palette,       permission: 'product:read' },
      { path: '/catalogs',   label: 'Tallas y más', icon: Layers,        permission: 'category:read' },
      { path: '/planning',   label: 'Planeación',   icon: ClipboardList, permission: 'planning:read' },
      { path: '/promotions', label: 'Promociones',  icon: Percent,       permission: 'promo:read' },
      { path: '/coupons',    label: 'Cupones',      icon: Ticket,        permission: 'coupon:read' },
    ],
  },
  {
    id: 'canales',
    label: 'Canales',
    icon: Share2,
    items: [
      { path: '/canales',    label: 'Redes sociales',  icon: Share2, permission: 'meta:read', tag: 'Nuevo' },
      { path: '/storefront', label: 'Tienda en línea', icon: Store,  permission: 'promo:read' },
    ],
  },
  {
    id: 'mensajes',
    label: 'Mensajes',
    icon: MessageSquare,
    items: [
      { path: '/inbox', label: 'Bandeja',  icon: MessageSquare, permission: 'order:read' },
      { path: '/notes', label: 'Notas',    icon: StickyNote,    permission: 'notes:read' },
    ],
  },
  {
    id: 'campanas',
    label: 'Campañas',
    icon: Megaphone,
    items: [
      { path: '/campanas', label: 'Anuncios y difusión', icon: Megaphone, permission: 'meta:read' },
    ],
  },
];

/** Administración va abajo, separada de las 5 secciones de trabajo */
export const ADMIN_ITEMS: NavItem[] = [
  { path: '/users',    label: 'Usuarios y Roles', icon: Users,    anyPermission: ['user:manage', 'role:manage'] },
  { path: '/audit',    label: 'Auditoría',        icon: FileText, permission: 'audit:read' },
  { path: '/settings', label: 'Configuración',    icon: Settings, disabled: true },
];

export function isPathActive(current: string, path: string) {
  return current === path || current.startsWith(path + '/');
}

/** Grupo al que pertenece la ruta actual (para abrirlo solo en móvil) */
export function groupForPath(current: string): string | null {
  for (const g of NAV_GROUPS) {
    if (g.items.some((i) => isPathActive(current, i.path))) return g.id;
  }
  return null;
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
