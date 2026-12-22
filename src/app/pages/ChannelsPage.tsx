// src/app/pages/ChannelsPage.tsx — Canales › Redes sociales
// Una tarjeta por proveedor, no por red: Meta (Facebook, Instagram y WhatsApp comparten
// una sola conexión) y TikTok. El catálogo por red ya no vive aquí: está en Productos
// con los chips de "Publicado en".
//
// El asistente de conexión se abre en esta misma ruta con ?vista=meta.
// Meta regresa del OAuth con ?connected=…&red=facebook&tab=conexion (o ?error=…):
// esos parámetros también abren el asistente, para no tocar el backend.
import { useSearchParams } from 'react-router';
import { ArrowLeft, CheckCircle2, AlertTriangle, CircleDot, Clock, ChevronRight, RefreshCw } from 'lucide-react';
import { ChannelGlyph } from '../components/channels/ChannelGlyph';
import { MetaConnectionWizard } from '../components/channels/MetaConnectionWizard';
import { RefreshButton } from '../components/RefreshButton';
import { useMetaConnection } from '../store/MetaConnectionContext';
import { useEnsureLoaded } from '../hooks/useEnsureLoaded';
import type { StepStatus } from '../../api/channels';
import type { ChannelId } from '../mockups/channels.mock';

const FOCUSABLE: ChannelId[] = ['facebook', 'instagram', 'whatsapp'];

export default function ChannelsPage() {
  const [params, setParams] = useSearchParams();
  const red = params.get('red') as ChannelId | null;
  const showWizard =
    params.get('vista') === 'meta' ||
    params.get('tab') === 'conexion' ||
    params.has('connected') ||
    params.has('error');

  if (showWizard) {
    const focus: ChannelId = red && FOCUSABLE.includes(red) ? red : 'facebook';
    return (
      <div className="max-w-4xl mx-auto space-y-4 pb-24">
        <button
          type="button"
          onClick={() => setParams({}, { replace: true })}
          className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-medium text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" /> Redes sociales
        </button>
        <MetaConnectionWizard focus={focus} />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-24">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">Redes sociales</h2>
        <p className="text-sm text-gray-500">
          Dónde vendes además de tu tienda. Se conecta una vez; lo que publicas se elige en Productos y en Marketing.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <MetaCard onOpen={(r) => setParams(r ? { vista: 'meta', red: r } : { vista: 'meta' })} />
        <TikTokCard />
      </div>
    </div>
  );
}

// ── Meta ─────────────────────────────────────────────────────────────

const PILL: Record<StepStatus, { label: string; cls: string; Icon: typeof CheckCircle2 }> = {
  ok: { label: 'Listo', cls: 'bg-emerald-50 text-emerald-700', Icon: CheckCircle2 },
  warning: { label: 'Revisar', cls: 'bg-amber-50 text-amber-800', Icon: AlertTriangle },
  action: { label: 'Te toca', cls: 'bg-blue-50 text-blue-700', Icon: CircleDot },
  blocked: { label: 'Lo ve Xokly', cls: 'bg-gray-100 text-gray-600', Icon: Clock },
  pending: { label: 'Después', cls: 'bg-gray-100 text-gray-500', Icon: Clock },
};

function Pill({ status }: { status: StepStatus }) {
  const p = PILL[status];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${p.cls}`}>
      <p.Icon className="w-3.5 h-3.5" />
      {p.label}
    </span>
  );
}

/** Peor estado de varios pasos (para resumir una red en una sola pastilla) */
function worst(...s: StepStatus[]): StepStatus {
  const rank: StepStatus[] = ['action', 'warning', 'blocked', 'pending', 'ok'];
  return rank.find((r) => s.includes(r)) ?? 'ok';
}

function MetaCard({ onOpen }: { onOpen: (red?: ChannelId) => void }) {
  const { health, status, lastFetch, refresh, ensureLoaded } = useMetaConnection();
  useEnsureLoaded(ensureLoaded);
  const failed = status === 'error';
  const loading = !health && !failed; // al actualizar se queda lo que ya se veía

  const s = health?.steps;
  const rows: { id: ChannelId; name: string; detail: string; status: StepStatus }[] = s
    ? [
        {
          id: 'facebook',
          name: 'Facebook',
          detail: s.pagina.pageName ?? (s.facebook.status === 'ok' ? 'Sin página elegida' : 'Sin conectar'),
          status: worst(s.facebook.status, s.pagina.status, s.catalogo.status),
        },
        {
          id: 'instagram',
          name: 'Instagram',
          detail: s.instagram.username
            ? `@${s.instagram.username}`
            : s.instagram.reason === 'not_linked'
              ? 'Falta ligarlo a la página'
              : s.instagram.reason === 'permission_not_enabled'
                ? 'Falta habilitarlo'
                : 'Falta dar permiso',
          status: s.instagram.status,
        },
        {
          id: 'whatsapp',
          name: 'WhatsApp',
          detail: s.whatsapp.number
            ? `${s.whatsapp.mode === 'propio' ? 'Tu número' : 'Número de Xokly'} ${s.whatsapp.number}`
            : 'Sin configurar',
          status: s.whatsapp.status,
        },
      ]
    : [];

  const pct = health ? Math.round((health.done / Math.max(1, health.total)) * 100) : 0;
  const toReview = health ? health.order.filter((k) => health.steps[k].status === 'warning').length : 0;

  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="flex -space-x-1.5">
          <ChannelGlyph channel="facebook" />
          <ChannelGlyph channel="instagram" />
          <ChannelGlyph channel="whatsapp" />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-gray-900">Meta</h3>
          <p className="text-sm text-gray-500">Facebook, Instagram y WhatsApp con una sola conexión.</p>
        </div>
      </div>

      {loading && (
        <div className="space-y-2" aria-busy="true">
          <div className="h-2 rounded-full bg-gray-100" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-11 rounded-lg bg-gray-50" />
          ))}
        </div>
      )}

      {!loading && failed && (
        <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700 flex items-center gap-3">
          No pudimos revisar la conexión.
          <button type="button" onClick={() => void refresh()} className="ml-auto inline-flex items-center gap-1.5 font-semibold text-gray-900">
            <RefreshCw className="w-4 h-4" /> Reintentar
          </button>
        </div>
      )}

      {health && (
        <>
          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
              <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-gray-600">
                {health.done} de {health.total} listos
                {toReview > 0 && ` · ${toReview} por revisar`}
              </p>
              <RefreshButton status={status} lastFetch={lastFetch} onRefresh={refresh} />
            </div>
          </div>

          <ul className="divide-y divide-gray-100 -mx-1">
            {rows.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onOpen(r.id)}
                  className="w-full flex items-center gap-3 min-h-[52px] px-1 text-left rounded-lg hover:bg-gray-50"
                >
                  <ChannelGlyph channel={r.id} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-gray-900">{r.name}</span>
                    <span className="block text-xs text-gray-500 truncate">{r.detail}</span>
                  </span>
                  <Pill status={r.status} />
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <button
        type="button"
        onClick={() => onOpen()}
        className="self-start min-h-[44px] px-4 rounded-lg bg-gray-900 text-white text-sm font-semibold"
      >
        {health && health.done === health.total && toReview === 0 ? 'Ver conexión' : 'Revisar conexión'}
      </button>
    </section>
  );
}

// ── TikTok ───────────────────────────────────────────────────────────

function TikTokCard() {
  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <ChannelGlyph channel="tiktok" />
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-gray-900">TikTok</h3>
          <p className="text-sm text-gray-500">Catálogo en TikTok Shop y videos como borrador desde el Estudio.</p>
        </div>
      </div>
      <p className="text-sm text-gray-600 rounded-lg bg-gray-50 p-3">Sin conectar.</p>
      <button
        type="button"
        disabled
        className="self-start min-h-[44px] px-4 rounded-lg border border-gray-200 text-sm font-semibold text-gray-500"
      >
        Conectar · Pronto
      </button>
    </section>
  );
}
