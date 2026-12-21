// src/app/pages/ChannelsPage.tsx
// MOCKUP — Canales > Redes sociales.
// Una sola vista con selector de red (Todas / FB / IG / WA / TikTok) y un solo catálogo:
// cada producto muestra en qué red está publicado. Datos de ejemplo, sin APIs.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Link2,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Search,
  Unplug,
  X,
} from 'lucide-react';
import { ChannelSwitcher } from '../components/channels/ChannelSwitcher';
import { ChannelGlyph } from '../components/channels/ChannelGlyph';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MetaConnectionWizard } from '../components/channels/MetaConnectionWizard';
import { useToast } from '../store/ToastContext';
import {
  CHANNELS,
  CHANNEL_ORDER,
  CONNECTIONS,
  MOCK_ACTIVITY,
  MOCK_PRODUCTS,
  STATUS_META,
  formatMXN,
  type ChannelId,
  type ChannelView,
  type MockProduct,
  type PublishStatus,
} from '../mockups/channels.mock';

type Tab = 'resumen' | 'catalogo' | 'conexion' | 'actividad';
type StatusFilter = 'all' | PublishStatus;

const VALID_VIEWS: ChannelView[] = ['all', ...CHANNEL_ORDER];

export default function ChannelsPage() {
  const [params, setParams] = useSearchParams();
  const rawView = params.get('red') as ChannelView | null;
  const view: ChannelView = rawView && VALID_VIEWS.includes(rawView) ? rawView : 'all';
  const defaultTab: Tab = view === 'all' ? 'resumen' : 'catalogo';
  const rawTab = params.get('tab') as Tab | null;
  const tab: Tab =
    rawTab && (view === 'all' ? ['resumen', 'catalogo'] : ['catalogo', 'conexion', 'actividad']).includes(rawTab)
      ? rawTab
      : defaultTab;

  const [products, setProducts] = useState<MockProduct[]>(MOCK_PRODUCTS);

  const alerts = useMemo(() => {
    const a: Partial<Record<ChannelId, boolean>> = {};
    for (const c of CHANNEL_ORDER) a[c] = products.some((p) => p.status[c] === 'error');
    return a;
  }, [products]);

  const setView = (v: ChannelView) => setParams(v === 'all' ? {} : { red: v }, { replace: true });
  const setTab = (t: Tab) => {
    const next: Record<string, string> = {};
    if (view !== 'all') next.red = view;
    if (t !== (view === 'all' ? 'resumen' : 'catalogo')) next.tab = t;
    setParams(next, { replace: true });
  };

  const tabs: { id: Tab; label: string }[] =
    view === 'all'
      ? [
          { id: 'resumen', label: 'Resumen' },
          { id: 'catalogo', label: 'Catálogo' },
        ]
      : [
          { id: 'catalogo', label: 'Catálogo' },
          { id: 'conexion', label: 'Conexión' },
          { id: 'actividad', label: 'Actividad' },
        ];

  return (
    <div className="max-w-6xl mx-auto space-y-4 pb-24">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Redes sociales</h2>
          <p className="text-sm text-gray-500">Un solo catálogo; aquí decides en qué red aparece cada producto.</p>
        </div>
        <span className="ml-auto text-[11px] font-medium px-2 py-1 rounded-full bg-amber-100 text-amber-800">
          Mockup · datos de ejemplo
        </span>
      </div>

      <ChannelSwitcher value={view} onChange={setView} alerts={alerts} />

      {view !== 'all' && <ChannelBanner channel={view} showAccount={tab !== 'conexion'} />}

      {/* Pestañas */}
      <div className="border-b border-gray-200 flex gap-4 overflow-x-auto">
        {tabs.map((t) => {
          const active = t.id === tab;
          const accent = view === 'all' ? '#059669' : CHANNELS[view].color;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors ${
                active ? 'font-semibold text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
              style={active ? { borderColor: accent } : undefined}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {view === 'all' && tab === 'resumen' && <Overview products={products} onPick={setView} />}
      {view === 'all' && tab === 'catalogo' && <CatalogMatrix products={products} onPick={setView} />}
      {view !== 'all' && tab === 'catalogo' && (
        <ChannelCatalog channel={view} products={products} setProducts={setProducts} />
      )}
      {view !== 'all' && tab === 'conexion' && <ConnectionPanel channel={view} />}
      {view !== 'all' && tab === 'actividad' && <ActivityList channel={view} />}
    </div>
  );
}

// ── Franja "Estás en…" ───────────────────────────────────────

// showAccount=false en Conexión: ahí manda el estado real del asistente, no el de ejemplo
function ChannelBanner({ channel, showAccount = true }: { channel: ChannelId; showAccount?: boolean }) {
  const def = CHANNELS[channel];
  const conn = CONNECTIONS[channel];
  return (
    <div
      className="rounded-xl border-l-4 px-4 py-3 flex flex-wrap items-center gap-3"
      style={{ background: def.tint, borderColor: def.color }}
    >
      <ChannelGlyph channel={channel} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-gray-500">Estás administrando</p>
        <p className="font-semibold" style={{ color: def.textColor }}>
          {def.name}
          {showAccount && conn.connected && <span className="font-normal text-gray-600"> · {conn.account}</span>}
        </p>
      </div>
      <div className="flex gap-2 w-full sm:w-auto">
        {def.capabilities.messages && (
          <Link
            to="/inbox"
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
          >
            <MessageSquare className="w-4 h-4" /> Mensajes
          </Link>
        )}
        {(def.capabilities.ads || def.capabilities.broadcast) && (
          <Link
            to={`/campanas?red=${channel}`}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 text-sm px-3 py-2 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
          >
            <Megaphone className="w-4 h-4" /> {def.capabilities.ads ? 'Anuncios' : 'Difusión'}
          </Link>
        )}
      </div>
    </div>
  );
}

// ── Todas: resumen ───────────────────────────────────────────

function Overview({ products, onPick }: { products: MockProduct[]; onPick: (v: ChannelView) => void }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {CHANNEL_ORDER.map((c) => {
        const def = CHANNELS[c];
        const conn = CONNECTIONS[c];
        const counts = { published: 0, pending: 0, error: 0, off: 0 } as Record<PublishStatus, number>;
        products.forEach((p) => (counts[p.status[c]] += 1));
        return (
          <button
            key={c}
            type="button"
            onClick={() => onPick(c)}
            className="text-left bg-white rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-sm transition p-4 border-t-4"
            style={{ borderTopColor: def.color }}
          >
            <div className="flex items-center gap-2">
              <ChannelGlyph channel={c} />
              <span className="font-semibold text-gray-900">{def.name}</span>
              <ChevronRight className="w-4 h-4 text-gray-400 ml-auto" />
            </div>
            {conn.connected ? (
              <>
                <p className="mt-1 text-xs text-gray-500 truncate">{conn.account}</p>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-2xl font-semibold text-gray-900">{counts.published}</span>
                  <span className="text-sm text-gray-500">de {products.length} publicados</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  {counts.error > 0 && <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700">{counts.error} con error</span>}
                  {counts.pending > 0 && <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">{counts.pending} pendientes</span>}
                  {counts.error === 0 && counts.pending === 0 && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">Todo al día</span>}
                </div>
              </>
            ) : (
              <>
                <p className="mt-1 text-xs text-gray-500">Sin conectar</p>
                <p className="mt-3 text-sm text-gray-600">Conecta {def.catalogLabel} para publicar tus productos.</p>
                <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium" style={{ color: def.textColor }}>
                  <Link2 className="w-4 h-4" /> Conectar
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Todas: catálogo con chips por red ────────────────────────

function StatusDot({ status, title }: { status: PublishStatus; title: string }) {
  const m = STATUS_META[status];
  return <span title={title} className={`inline-block w-2.5 h-2.5 rounded-full ${m.dot}`} />;
}

function Swatch({ color }: { color: string }) {
  return <span className="w-10 h-10 rounded-lg ring-1 ring-black/10 shrink-0" style={{ background: color }} />;
}

function CatalogMatrix({ products, onPick }: { products: MockProduct[]; onPick: (v: ChannelView) => void }) {
  const [q, setQ] = useState('');
  const list = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.sku.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={q} onChange={setQ} />
        <Legend />
      </div>

      {/* Desktop: tabla producto × red */}
      <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500">
            <tr>
              <th className="text-left font-medium px-4 py-2.5">Producto</th>
              <th className="text-right font-medium px-4 py-2.5">Precio</th>
              <th className="text-right font-medium px-4 py-2.5">Stock</th>
              {CHANNEL_ORDER.map((c) => (
                <th key={c} className="px-3 py-2.5">
                  <button type="button" onClick={() => onPick(c)} className="mx-auto flex items-center gap-1.5 font-medium hover:text-gray-800">
                    <ChannelGlyph channel={c} size="sm" />
                    {CHANNELS[c].name}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {list.map((p) => (
              <tr key={p.id} className="hover:bg-gray-50/60">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <Swatch color={p.swatch} />
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 truncate">{p.name}</p>
                      <p className="text-xs text-gray-500">{p.sku}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-right text-gray-700">{formatMXN(p.price)}</td>
                <td className={`px-4 py-2.5 text-right ${p.stock === 0 ? 'text-red-600 font-medium' : 'text-gray-700'}`}>{p.stock}</td>
                {CHANNEL_ORDER.map((c) => {
                  const s = p.status[c];
                  const m = STATUS_META[s];
                  return (
                    <td key={c} className="px-3 py-2.5 text-center">
                      <span className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full ring-1 ${m.cls}`} title={p.error?.[c] ?? m.label}>
                        <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
                        {m.short}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Móvil: tarjetas con una fila de redes */}
      <div className="md:hidden space-y-2">
        {list.map((p) => (
          <div key={p.id} className="bg-white rounded-xl border border-gray-200 p-3">
            <div className="flex items-center gap-3">
              <Swatch color={p.swatch} />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-gray-900 truncate">{p.name}</p>
                <p className="text-xs text-gray-500">
                  {formatMXN(p.price)} · <span className={p.stock === 0 ? 'text-red-600' : ''}>{p.stock} en stock</span>
                </p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {CHANNEL_ORDER.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onPick(c)}
                  className="flex flex-col items-center gap-1 py-1.5 rounded-lg bg-gray-50"
                >
                  <ChannelGlyph channel={c} size="sm" />
                  <span className="flex items-center gap-1 text-[11px] text-gray-600">
                    <StatusDot status={p.status[c]} title={STATUS_META[p.status[c]].label} />
                    {STATUS_META[p.status[c]].short}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-gray-500">
      {(Object.keys(STATUS_META) as PublishStatus[]).map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${STATUS_META[s].dot}`} />
          {STATUS_META[s].label}
        </span>
      ))}
    </div>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="relative w-full sm:w-72">
      <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Buscar por nombre o SKU"
        className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
      />
    </label>
  );
}

// ── Una red: catálogo con acciones ───────────────────────────

function ChannelCatalog({
  channel,
  products,
  setProducts,
}: {
  channel: ChannelId;
  products: MockProduct[];
  setProducts: React.Dispatch<React.SetStateAction<MockProduct[]>>;
}) {
  const def = CHANNELS[channel];
  const conn = CONNECTIONS[channel];
  const { showToast } = useToast();
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<null | { action: 'publish' | 'unpublish'; ids: string[] }>(null);

  if (!conn.connected) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-gray-300 p-8 text-center">
        <div className="mx-auto w-fit"><ChannelGlyph channel={channel} size="lg" /></div>
        <p className="mt-3 font-semibold text-gray-900">{def.name} todavía no está conectado</p>
        <p className="mt-1 text-sm text-gray-500 max-w-md mx-auto">
          Para publicar aquí necesitas una cuenta de vendedor en {def.catalogLabel}. Tus productos ya están listos en el catálogo.
        </p>
        <button
          type="button"
          onClick={() => showToast('info', `Mockup: aquí se abriría la conexión con ${def.name}.`)}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium"
          style={{ background: def.color }}
        >
          <Link2 className="w-4 h-4" /> Conectar {def.name}
        </button>
      </div>
    );
  }

  const counts: Record<PublishStatus, number> = { published: 0, pending: 0, error: 0, off: 0 };
  products.forEach((p) => (counts[p.status[channel]] += 1));

  const list = products.filter(
    (p) =>
      (filter === 'all' || p.status[channel] === filter) &&
      (p.name.toLowerCase().includes(q.toLowerCase()) || p.sku.toLowerCase().includes(q.toLowerCase())),
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const allSelected = list.length > 0 && list.every((p) => selected.has(p.id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(list.map((p) => p.id)));

  const apply = (action: 'publish' | 'unpublish', ids: string[]) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (!ids.includes(p.id)) return p;
        const status: PublishStatus = action === 'publish' ? (p.stock === 0 ? 'pending' : 'published') : 'off';
        const error = { ...p.error };
        delete error[channel];
        return { ...p, status: { ...p.status, [channel]: status }, error, lastSync: { ...p.lastSync, [channel]: 'ahora' } };
      }),
    );
    setSelected(new Set());
    showToast(
      'success',
      action === 'publish'
        ? `${ids.length} producto(s) enviados a ${def.name}`
        : `${ids.length} producto(s) quitados de ${def.name}`,
    );
  };

  const filters: { id: StatusFilter; label: string; n: number }[] = [
    { id: 'all', label: 'Todos', n: products.length },
    { id: 'published', label: 'Publicados', n: counts.published },
    { id: 'off', label: 'Sin publicar', n: counts.off },
    { id: 'pending', label: 'Pendientes', n: counts.pending },
    { id: 'error', label: 'Con error', n: counts.error },
  ];

  return (
    <div className="space-y-3">
      {conn.warning && (
        <div className="flex gap-2 text-sm rounded-lg bg-amber-50 text-amber-800 px-3 py-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          {conn.warning}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <SearchBox value={q} onChange={setQ} />
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none]">
          <div className="inline-flex gap-1.5">
            {filters.map((f) => {
              const active = f.id === filter;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`whitespace-nowrap text-xs px-2.5 py-1.5 rounded-full border ${
                    active ? 'font-semibold' : 'bg-white text-gray-600 border-gray-200'
                  }`}
                  style={active ? { background: def.tint, color: def.textColor, borderColor: def.color } : undefined}
                >
                  {f.label} <span className="opacity-70">{f.n}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Desktop */}
      <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500">
            <tr>
              <th className="w-10 px-4 py-2.5">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Seleccionar todos" style={{ accentColor: def.color }} />
              </th>
              <th className="text-left font-medium px-2 py-2.5">Producto</th>
              <th className="text-right font-medium px-4 py-2.5">Precio</th>
              <th className="text-right font-medium px-4 py-2.5">Stock</th>
              <th className="text-left font-medium px-4 py-2.5">En {def.name}</th>
              <th className="text-left font-medium px-4 py-2.5">Última sync</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {list.map((p) => {
              const s = p.status[channel];
              const m = STATUS_META[s];
              return (
                <tr key={p.id} className={selected.has(p.id) ? '' : 'hover:bg-gray-50/60'} style={selected.has(p.id) ? { background: def.tint } : undefined}>
                  <td className="px-4 py-2.5">
                    <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Seleccionar ${p.name}`} style={{ accentColor: def.color }} />
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="flex items-center gap-3">
                      <Swatch color={p.swatch} />
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900 truncate">{p.name}</p>
                        <p className="text-xs text-gray-500">{p.sku}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right text-gray-700">{formatMXN(p.price)}</td>
                  <td className={`px-4 py-2.5 text-right ${p.stock === 0 ? 'text-red-600 font-medium' : 'text-gray-700'}`}>{p.stock}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full ring-1 ${m.cls}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
                      {m.label}
                    </span>
                    {p.error?.[channel] && <p className="mt-1 text-xs text-red-600">{p.error[channel]}</p>}
                  </td>
                  <td className="px-4 py-2.5 text-gray-500">{p.lastSync?.[channel] ?? '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    <RowAction status={s} channel={channel} onPublish={() => apply('publish', [p.id])} onUnpublish={() => setConfirm({ action: 'unpublish', ids: [p.id] })} />
                  </td>
                </tr>
              );
            })}
            {list.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No hay productos con ese filtro.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Móvil */}
      <div className="md:hidden space-y-2">
        {list.length > 0 && (
          <label className="flex items-center gap-2 text-sm text-gray-600 px-1">
            <input type="checkbox" checked={allSelected} onChange={toggleAll} style={{ accentColor: def.color }} />
            Seleccionar todos ({list.length})
          </label>
        )}
        {list.map((p) => {
          const s = p.status[channel];
          const m = STATUS_META[s];
          const isSel = selected.has(p.id);
          return (
            <div
              key={p.id}
              className="bg-white rounded-xl border p-3"
              style={{ borderColor: isSel ? def.color : '#E5E7EB', background: isSel ? def.tint : undefined }}
            >
              <div className="flex items-start gap-3">
                <input type="checkbox" checked={isSel} onChange={() => toggle(p.id)} className="mt-3" aria-label={`Seleccionar ${p.name}`} style={{ accentColor: def.color }} />
                <Swatch color={p.swatch} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-gray-900 truncate">{p.name}</p>
                  <p className="text-xs text-gray-500">
                    {formatMXN(p.price)} · <span className={p.stock === 0 ? 'text-red-600' : ''}>{p.stock} en stock</span>
                  </p>
                  <span className={`mt-1.5 inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full ring-1 ${m.cls}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
                    {m.label}
                  </span>
                  {p.error?.[channel] && <p className="mt-1 text-xs text-red-600">{p.error[channel]}</p>}
                </div>
              </div>
              <div className="mt-2 flex justify-end">
                <RowAction status={s} channel={channel} onPublish={() => apply('publish', [p.id])} onUnpublish={() => setConfirm({ action: 'unpublish', ids: [p.id] })} />
              </div>
            </div>
          );
        })}
        {list.length === 0 && <p className="text-center text-sm text-gray-500 py-8">No hay productos con ese filtro.</p>}
      </div>

      {/* Barra de acciones masivas: siempre dice en qué red vas a actuar */}
      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 lg:left-60 z-30 p-3">
          <div
            className="max-w-3xl mx-auto rounded-xl shadow-lg text-white px-4 py-3 flex flex-wrap items-center gap-2"
            style={{ background: channel === 'whatsapp' ? '#0F7A3D' : def.color }}
          >
            <ChannelGlyph channel={channel} size="sm" />
            <span className="text-sm font-medium">
              {selected.size} seleccionado{selected.size > 1 ? 's' : ''} · {def.name}
            </span>
            <div className="ml-auto flex gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setConfirm({ action: 'unpublish', ids: [...selected] })}
                className="flex-1 sm:flex-none text-sm px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25"
              >
                Quitar
              </button>
              <button
                type="button"
                onClick={() => setConfirm({ action: 'publish', ids: [...selected] })}
                className="flex-1 sm:flex-none text-sm px-3 py-1.5 rounded-lg bg-white font-medium"
                style={{ color: def.textColor }}
              >
                Publicar en {def.name}
              </button>
              <button type="button" onClick={() => setSelected(new Set())} aria-label="Limpiar selección" className="p-1.5 rounded-lg hover:bg-white/15">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!confirm}
        title={
          confirm
            ? confirm.action === 'publish'
              ? `¿Publicar ${confirm.ids.length} producto(s) en ${def.name}?`
              : `¿Quitar ${confirm.ids.length} producto(s) de ${def.name}?`
            : ''
        }
        message={
          confirm?.action === 'unpublish'
            ? `Dejarán de verse en ${def.name}. Siguen en tu catálogo y en las demás redes.`
            : `Se enviarán a ${def.catalogLabel}. Los que no tengan stock quedan como pendientes.`
        }
        confirmLabel={confirm?.action === 'publish' ? `Publicar en ${def.name}` : `Quitar de ${def.name}`}
        variant={confirm?.action === 'unpublish' ? 'destructive' : 'default'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) apply(confirm.action, confirm.ids);
          setConfirm(null);
        }}
      />
    </div>
  );
}

function RowAction({
  status,
  channel,
  onPublish,
  onUnpublish,
}: {
  status: PublishStatus;
  channel: ChannelId;
  onPublish: () => void;
  onUnpublish: () => void;
}) {
  const def = CHANNELS[channel];
  if (status === 'published' || status === 'pending') {
    return (
      <button type="button" onClick={onUnpublish} className="text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50">
        Quitar
      </button>
    );
  }
  if (status === 'error') {
    return (
      <button type="button" onClick={onPublish} className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 bg-red-50 hover:bg-red-100">
        <RefreshCw className="w-3.5 h-3.5" /> Reintentar
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onPublish}
      className="text-xs px-2.5 py-1.5 rounded-lg border font-medium"
      style={{ color: def.textColor, borderColor: def.color, background: def.tint }}
    >
      Publicar
    </button>
  );
}

// ── Una red: conexión ────────────────────────────────────────

function ConnectionPanel({ channel }: { channel: ChannelId }) {
  // Facebook, Instagram y WhatsApp: asistente real conectado a META-CATALOGS
  if (channel !== 'tiktok') return <MetaConnectionWizard focus={channel} />;
  const def = CHANNELS[channel];
  const conn = CONNECTIONS[channel];
  const { showToast } = useToast();
  const [confirmOff, setConfirmOff] = useState(false);

  const caps: { label: string; on: boolean }[] = [
    { label: 'Catálogo / venta', on: def.capabilities.catalog },
    { label: 'Mensajes en la Bandeja', on: def.capabilities.messages },
    { label: def.capabilities.ads === 'tiktok' ? 'Anuncios (TikTok Ads)' : 'Anuncios (Meta Ads)', on: !!def.capabilities.ads },
    { label: 'Difusión con plantillas', on: def.capabilities.broadcast },
  ];

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center gap-3">
          <ChannelGlyph channel={channel} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-gray-900">{conn.connected ? conn.account : `${def.name} sin conectar`}</p>
            <p className="text-sm text-gray-500">{conn.connected ? conn.detail : def.catalogLabel}</p>
          </div>
          {conn.connected ? (
            <span className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" /> Conectado
            </span>
          ) : (
            <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600">Sin conectar</span>
          )}
        </div>
        {conn.connected && <p className="mt-3 text-xs text-gray-500">Conectado desde {conn.connectedAt}</p>}
        {conn.warning && (
          <div className="mt-3 flex gap-2 text-sm rounded-lg bg-amber-50 text-amber-800 px-3 py-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            {conn.warning}
          </div>
        )}
        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          {conn.connected ? (
            <>
              <button
                type="button"
                onClick={() => showToast('info', `Mockup: aquí se reconectaría ${def.name}.`)}
                className="inline-flex items-center justify-center gap-2 text-sm px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50"
              >
                <RefreshCw className="w-4 h-4" /> Reconectar
              </button>
              <button
                type="button"
                onClick={() => setConfirmOff(true)}
                className="inline-flex items-center justify-center gap-2 text-sm px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
              >
                <Unplug className="w-4 h-4" /> Desconectar
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => showToast('info', `Mockup: aquí se abriría la conexión con ${def.name}.`)}
              className="inline-flex items-center justify-center gap-2 text-sm px-4 py-2 rounded-lg text-white font-medium"
              style={{ background: def.color }}
            >
              <Link2 className="w-4 h-4" /> Conectar {def.name}
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <p className="text-sm font-semibold text-gray-900">Qué puedes hacer en {def.name}</p>
        <ul className="mt-2 space-y-1.5">
          {caps.map((c) => (
            <li key={c.label} className={`flex items-center gap-2 text-sm ${c.on ? 'text-gray-700' : 'text-gray-400 line-through'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${c.on ? 'bg-emerald-500' : 'bg-gray-300'}`} />
              {c.label}
            </li>
          ))}
        </ul>
      </div>

      <ConfirmDialog
        isOpen={confirmOff}
        title={`¿Desconectar ${def.name}?`}
        message={`Tus productos dejarán de sincronizarse con ${def.name}. Tu catálogo no se borra.`}
        confirmLabel={`Desconectar ${def.name}`}
        variant="destructive"
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false);
          showToast('info', `Mockup: ${def.name} no se desconectó de verdad.`);
        }}
      />
    </div>
  );
}

// ── Una red: actividad ───────────────────────────────────────

function ActivityList({ channel }: { channel: ChannelId }) {
  const items = MOCK_ACTIVITY[channel];
  if (items.length === 0) {
    return <p className="text-sm text-gray-500 py-8 text-center">Sin actividad todavía.</p>;
  }
  const color = { ok: 'bg-emerald-500', warn: 'bg-amber-500', error: 'bg-red-500' };
  return (
    <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
      {items.map((a) => (
        <div key={a.id} className="flex items-start gap-3 px-4 py-3">
          <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${color[a.kind]}`} />
          <div className="min-w-0">
            <p className="text-sm text-gray-800">{a.text}</p>
            <p className="text-xs text-gray-500">{a.when}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
