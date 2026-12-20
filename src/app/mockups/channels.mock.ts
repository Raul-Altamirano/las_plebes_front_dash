// src/app/mockups/channels.mock.ts
// MOCKUP — datos de ejemplo para la pantalla "Canales > Redes sociales".
// No llama a ninguna API. Cuando se apruebe el diseño, esto se reemplaza por
// META-CATALOGS (FB/IG), WAB-MANAGER (WA) y la lambda nueva de TikTok Shop.

export type ChannelId = 'facebook' | 'instagram' | 'whatsapp' | 'tiktok';
export type ChannelView = 'all' | ChannelId;

/** Qué puede hacer cada red: las pestañas y botones se muestran según esto */
export type ChannelCapabilities = {
  catalog: boolean;          // publicar productos del catálogo
  messages: boolean;         // conversaciones que llegan a Mensajes
  ads: 'meta' | 'tiktok' | null; // anuncios pagados (Campañas)
  broadcast: boolean;        // difusión con plantillas (solo WA)
};

export type ChannelDef = {
  id: ChannelId;
  name: string;
  /** Color de marca: bordes, barras y fondos */
  color: string;
  /** Tono legible para texto sobre blanco */
  textColor: string;
  /** Fondo suave para la franja de "Estás en…" */
  tint: string;
  catalogLabel: string;
  capabilities: ChannelCapabilities;
};

export const CHANNELS: Record<ChannelId, ChannelDef> = {
  facebook: {
    id: 'facebook',
    name: 'Facebook',
    color: '#1877F2',
    textColor: '#0b5cc7',
    tint: '#EEF4FE',
    catalogLabel: 'Catálogo de Meta · Tienda de Facebook',
    capabilities: { catalog: true, messages: true, ads: 'meta', broadcast: false },
  },
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    color: '#D62976',
    textColor: '#B01F60',
    tint: '#FDEFF5',
    catalogLabel: 'Instagram Shopping (mismo catálogo de Meta)',
    capabilities: { catalog: true, messages: true, ads: 'meta', broadcast: false },
  },
  whatsapp: {
    id: 'whatsapp',
    name: 'WhatsApp',
    color: '#25D366',
    textColor: '#0F7A3D',
    tint: '#EAFBF1',
    catalogLabel: 'Catálogo de WhatsApp Business',
    capabilities: { catalog: true, messages: true, ads: null, broadcast: true },
  },
  tiktok: {
    id: 'tiktok',
    name: 'TikTok',
    color: '#111111',
    textColor: '#111111',
    tint: '#F2F2F3',
    catalogLabel: 'TikTok Shop',
    capabilities: { catalog: true, messages: false, ads: 'tiktok', broadcast: false },
  },
};

export const CHANNEL_ORDER: ChannelId[] = ['facebook', 'instagram', 'whatsapp', 'tiktok'];

/** Color de "Todas": el verde de la marca del dash */
export const ALL_VIEW = { name: 'Todas', color: '#059669', textColor: '#047857', tint: '#ECFDF5' };

// ── Conexiones ───────────────────────────────────────────────

export type Connection = {
  connected: boolean;
  account?: string;
  detail?: string;
  /** Aviso pendiente (App Review, permisos…) */
  warning?: string;
  connectedAt?: string;
};

export const CONNECTIONS: Record<ChannelId, Connection> = {
  facebook: {
    connected: true,
    account: 'Las Plebes (página)',
    detail: '1 página activa · 1 catálogo',
    warning: 'Falta el App Review de catalog_management: por ahora solo tú ves los cambios.',
    connectedAt: '13 abr 2026',
  },
  instagram: {
    connected: true,
    account: '@lasplebes.mx',
    detail: 'Cuenta profesional ligada a la página de Facebook',
    connectedAt: '13 abr 2026',
  },
  whatsapp: {
    connected: true,
    account: '+52 55 •••• 4048',
    detail: 'Número asignado por Xokly · 2 plantillas aprobadas',
    connectedAt: '11 may 2026',
  },
  tiktok: { connected: false },
};

// ── Catálogo único ───────────────────────────────────────────

export type PublishStatus = 'published' | 'pending' | 'error' | 'off';

export const STATUS_META: Record<PublishStatus, { label: string; short: string; cls: string; dot: string }> = {
  published: { label: 'Publicado',    short: 'Publicado', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  pending:   { label: 'Pendiente',    short: 'Pendiente', cls: 'bg-amber-50 text-amber-700 ring-amber-200',       dot: 'bg-amber-500' },
  error:     { label: 'Con error',    short: 'Error',     cls: 'bg-red-50 text-red-700 ring-red-200',             dot: 'bg-red-500' },
  off:       { label: 'Sin publicar', short: 'No',        cls: 'bg-gray-50 text-gray-500 ring-gray-200',          dot: 'bg-gray-300' },
};

export type MockProduct = {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
  swatch: string;
  status: Record<ChannelId, PublishStatus>;
  error?: Partial<Record<ChannelId, string>>;
  lastSync?: Partial<Record<ChannelId, string>>;
};

export const MOCK_PRODUCTS: MockProduct[] = [
  {
    id: 'p1', name: 'Bota vaquera Culiacán', sku: 'LP-00001-25-01', price: 1890, stock: 12, swatch: '#7A4A2A',
    status: { facebook: 'published', instagram: 'published', whatsapp: 'published', tiktok: 'off' },
    lastSync: { facebook: 'hace 2 h', instagram: 'hace 2 h', whatsapp: 'ayer' },
  },
  {
    id: 'p2', name: 'Botín Sinaloa negro', sku: 'LP-00002-24-01', price: 1650, stock: 8, swatch: '#1F1F1F',
    status: { facebook: 'published', instagram: 'error', whatsapp: 'published', tiktok: 'off' },
    error: { instagram: 'La foto principal mide menos de 500 px.' },
    lastSync: { facebook: 'hace 2 h', instagram: 'hace 2 h', whatsapp: 'ayer' },
  },
  {
    id: 'p3', name: 'Bota texana miel', sku: 'LP-00003-25-02', price: 2150, stock: 5, swatch: '#C08A3E',
    status: { facebook: 'published', instagram: 'published', whatsapp: 'off', tiktok: 'off' },
    lastSync: { facebook: 'hace 2 h', instagram: 'hace 2 h' },
  },
  {
    id: 'p4', name: 'Botín charro hueso', sku: 'LP-00004-23-01', price: 1790, stock: 0, swatch: '#E8DCC4',
    status: { facebook: 'pending', instagram: 'pending', whatsapp: 'off', tiktok: 'off' },
    lastSync: {},
  },
  {
    id: 'p5', name: 'Bota alta Mazatlán vino', sku: 'LP-00005-25-01', price: 2390, stock: 3, swatch: '#6B1E2E',
    status: { facebook: 'off', instagram: 'published', whatsapp: 'published', tiktok: 'off' },
    lastSync: { instagram: 'hace 1 d', whatsapp: 'hace 1 d' },
  },
  {
    id: 'p6', name: 'Bota de gamuza arena', sku: 'LP-00006-24-03', price: 1990, stock: 9, swatch: '#CDB28A',
    status: { facebook: 'error', instagram: 'off', whatsapp: 'off', tiktok: 'off' },
    error: { facebook: 'Falta la talla en una variante.' },
    lastSync: { facebook: 'hace 3 h' },
  },
  {
    id: 'p7', name: 'Botín punta fina blanco', sku: 'LP-00007-25-01', price: 1750, stock: 14, swatch: '#F4F1EA',
    status: { facebook: 'published', instagram: 'published', whatsapp: 'published', tiktok: 'off' },
    lastSync: { facebook: 'hace 2 h', instagram: 'hace 2 h', whatsapp: 'ayer' },
  },
  {
    id: 'p8', name: 'Bota vaquera bordada', sku: 'LP-00008-24-02', price: 2490, stock: 6, swatch: '#3B2A20',
    status: { facebook: 'off', instagram: 'off', whatsapp: 'off', tiktok: 'off' },
    lastSync: {},
  },
];

// ── Actividad ────────────────────────────────────────────────

export type ActivityItem = { id: string; when: string; text: string; kind: 'ok' | 'warn' | 'error' };

export const MOCK_ACTIVITY: Record<ChannelId, ActivityItem[]> = {
  facebook: [
    { id: 'a1', when: 'Hoy 13:20', text: '5 productos sincronizados', kind: 'ok' },
    { id: 'a2', when: 'Hoy 13:20', text: 'Bota de gamuza arena rechazada: falta la talla en una variante', kind: 'error' },
    { id: 'a3', when: 'Ayer 18:05', text: 'Catálogo activo cambiado a "Las Plebes – principal"', kind: 'warn' },
  ],
  instagram: [
    { id: 'b1', when: 'Hoy 13:21', text: '4 productos visibles en Shopping', kind: 'ok' },
    { id: 'b2', when: 'Hoy 13:21', text: 'Botín Sinaloa negro: la foto principal mide menos de 500 px', kind: 'error' },
  ],
  whatsapp: [
    { id: 'c1', when: 'Ayer 10:40', text: '4 productos en el catálogo de WhatsApp', kind: 'ok' },
    { id: 'c2', when: '11 may', text: 'Webhook verificado por Meta', kind: 'ok' },
  ],
  tiktok: [],
};

export function countByStatus(channel: ChannelId) {
  const counts: Record<PublishStatus, number> = { published: 0, pending: 0, error: 0, off: 0 };
  for (const p of MOCK_PRODUCTS) counts[p.status[channel]] += 1;
  return counts;
}

export const formatMXN = (n: number) =>
  n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
