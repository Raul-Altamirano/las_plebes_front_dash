// src/app/config/channels.ts
// Sistema de diseño de Canales: identidad de cada red (color, tonos, nombre) y qué puede hacer.
// Lo usan el selector de red, el asistente de conexión y (después) el Main Dash.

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
