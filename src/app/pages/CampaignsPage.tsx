// src/app/pages/CampaignsPage.tsx
// MOCKUP — Campañas: anuncios pagados (Meta Ads = FB + IG, TikTok Ads) y difusión por WhatsApp.
// Solo diseño, datos de ejemplo. Construirlo de verdad requiere ads_management (App Review)
// en Meta y una app aparte en TikTok for Business.
import { useSearchParams } from 'react-router';
import { AlertTriangle, Link2, Plus } from 'lucide-react';
import { ChannelGlyph } from '../components/channels/ChannelGlyph';
import { CHANNELS, formatMXN } from '../mockups/channels.mock';
import { useToast } from '../store/ToastContext';

type Kind = 'meta' | 'tiktok' | 'difusion';

const KINDS: { id: Kind; label: string; color: string; tint: string; text: string }[] = [
  { id: 'meta', label: 'Meta Ads', color: CHANNELS.facebook.color, tint: CHANNELS.facebook.tint, text: CHANNELS.facebook.textColor },
  { id: 'tiktok', label: 'TikTok Ads', color: CHANNELS.tiktok.color, tint: CHANNELS.tiktok.tint, text: CHANNELS.tiktok.textColor },
  { id: 'difusion', label: 'Difusión WhatsApp', color: CHANNELS.whatsapp.color, tint: CHANNELS.whatsapp.tint, text: CHANNELS.whatsapp.textColor },
];

const fromParam = (r: string | null): Kind =>
  r === 'tiktok' ? 'tiktok' : r === 'whatsapp' || r === 'difusion' ? 'difusion' : 'meta';

type Campaign = { id: string; name: string; status: 'Activa' | 'Pausada' | 'Borrador'; where: string; budget: number; spent: number; result: string };

const META_CAMPAIGNS: Campaign[] = [
  { id: 'm1', name: 'Botas vaqueras · Diciembre', status: 'Activa', where: 'Facebook + Instagram', budget: 1500, spent: 820, result: '46 chats a WhatsApp' },
  { id: 'm2', name: 'Reels botín Sinaloa', status: 'Pausada', where: 'Instagram', budget: 600, spent: 600, result: '12,400 vistas' },
  { id: 'm3', name: 'Regalo de Reyes', status: 'Borrador', where: 'Facebook + Instagram', budget: 1000, spent: 0, result: '—' },
];

const BROADCASTS: Campaign[] = [
  { id: 'd1', name: 'Nuevos modelos de temporada', status: 'Borrador', where: 'Clientas con compra', budget: 0, spent: 0, result: 'Plantilla en revisión' },
];

export default function CampaignsPage() {
  const [params, setParams] = useSearchParams();
  const kind = fromParam(params.get('red'));
  const k = KINDS.find((x) => x.id === kind)!;
  const { showToast } = useToast();

  const rows = kind === 'meta' ? META_CAMPAIGNS : kind === 'difusion' ? BROADCASTS : [];

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Campañas</h2>
          <p className="text-sm text-gray-500">Anuncios pagados y mensajes de difusión, todo desde aquí.</p>
        </div>
        <span className="ml-auto text-[11px] font-medium px-2 py-1 rounded-full bg-amber-100 text-amber-800">
          Mockup · datos de ejemplo
        </span>
      </div>

      {/* Selector: Meta agrupa FB + IG porque una campaña puede salir en las dos */}
      <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none]">
        <div className="inline-flex gap-2 sm:gap-1 sm:p-1 sm:bg-white sm:border sm:border-gray-200 sm:rounded-xl">
          {KINDS.map((x) => {
            const active = x.id === kind;
            return (
              <button
                key={x.id}
                type="button"
                onClick={() => setParams({ red: x.id }, { replace: true })}
                className={`flex items-center gap-2 whitespace-nowrap rounded-full sm:rounded-lg px-3 py-2 text-sm border sm:border-0 ${
                  active ? 'font-semibold' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
                style={active ? { background: x.tint, color: x.text, borderColor: x.color } : undefined}
              >
                {x.id === 'meta' ? (
                  <span className="flex -space-x-1">
                    <ChannelGlyph channel="facebook" size="sm" />
                    <ChannelGlyph channel="instagram" size="sm" />
                  </span>
                ) : (
                  <ChannelGlyph channel={x.id === 'tiktok' ? 'tiktok' : 'whatsapp'} size="sm" />
                )}
                {x.label}
              </button>
            );
          })}
        </div>
      </div>

      {kind === 'meta' && (
        <div className="flex gap-2 text-sm rounded-lg bg-amber-50 text-amber-800 px-3 py-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          Para crear y medir anuncios desde aquí falta pedir a Meta el permiso ads_management (App Review).
        </div>
      )}

      {kind === 'tiktok' ? (
        <div className="bg-white rounded-xl border border-dashed border-gray-300 p-8 text-center">
          <div className="mx-auto w-fit"><ChannelGlyph channel="tiktok" size="lg" /></div>
          <p className="mt-3 font-semibold text-gray-900">Conecta tu cuenta de anuncios de TikTok</p>
          <p className="mt-1 text-sm text-gray-500 max-w-md mx-auto">
            Es una conexión aparte de TikTok Shop: una es para vender y otra para pagar anuncios.
          </p>
          <button
            type="button"
            onClick={() => showToast('info', 'Mockup: aquí se conectaría TikTok Ads.')}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium bg-gray-900"
          >
            <Link2 className="w-4 h-4" /> Conectar TikTok Ads
          </button>
        </div>
      ) : (
        <>
          {kind === 'meta' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                ['Gastado este mes', formatMXN(1420)],
                ['Personas alcanzadas', '18,900'],
                ['Chats a WhatsApp', '46'],
                ['Costo por chat', formatMXN(31)],
              ].map(([label, value]) => (
                <div key={label} className="bg-white rounded-xl border border-gray-200 p-3 border-t-4" style={{ borderTopColor: k.color }}>
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="mt-1 text-lg font-semibold text-gray-900">{value}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-900">
              {kind === 'meta' ? 'Campañas' : 'Difusiones'} <span className="text-gray-400 font-normal">{rows.length}</span>
            </p>
            <button
              type="button"
              onClick={() => showToast('info', 'Mockup: aquí empezaría el asistente para crear.')}
              className="inline-flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg text-white font-medium"
              style={{ background: kind === 'difusion' ? '#0F7A3D' : k.color }}
            >
              <Plus className="w-4 h-4" /> {kind === 'meta' ? 'Nueva campaña' : 'Nueva difusión'}
            </button>
          </div>

          <div className="space-y-2">
            {rows.map((c) => {
              const pct = c.budget > 0 ? Math.round((c.spent / c.budget) * 100) : 0;
              const badge =
                c.status === 'Activa' ? 'bg-emerald-50 text-emerald-700' : c.status === 'Pausada' ? 'bg-gray-100 text-gray-600' : 'bg-amber-50 text-amber-700';
              return (
                <div key={c.id} className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-gray-900 truncate">{c.name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${badge}`}>{c.status}</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{c.where}</p>
                  </div>
                  {c.budget > 0 && (
                    <div className="sm:w-48">
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>{formatMXN(c.spent)}</span>
                        <span>de {formatMXN(c.budget)}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: k.color }} />
                      </div>
                    </div>
                  )}
                  <p className="text-sm text-gray-700 sm:w-44 sm:text-right">{c.result}</p>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
