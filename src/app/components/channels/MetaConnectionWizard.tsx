// Asistente de conexión con Meta (Facebook, Instagram y WhatsApp) para Canales → Conexión.
// Lee el estado real de la tienda (GET /api/v1/channels/meta/health) y guía paso a paso.
// Datos de la sección: se piden al entrar y se actualizan con "Actualizar" (carga por sección).
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Loader2, RefreshCw, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { useToast } from '../../store/ToastContext';
import { RefreshButton } from '../RefreshButton';
import { getMetaHealth, refreshInstagram, type MetaHealth, type StepStatus } from '../../../api/channels';
import { initFacebookOAuth, toggleFacebookPage, selectPageCatalog, refreshPageCatalogs } from '../../../api/marketplaces';
import { CHANNELS, type ChannelId } from '../../config/channels';
import { ChannelGlyph } from './ChannelGlyph';
import { SetupChecklist, type ChecklistStep } from './setup/SetupChecklist';
import { HelpSteps } from './setup/HelpSteps';

const META_SETTINGS_URL = 'https://business.facebook.com/latest/settings';
const COMMERCE_URL = 'https://business.facebook.com/commerce';

const QUALITY: Record<string, string> = { GREEN: 'buena', YELLOW: 'media', RED: 'baja' };

const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

function Btn({
  children,
  onClick,
  busy,
  variant = 'primary',
  accent,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  busy?: boolean;
  variant?: 'primary' | 'secondary';
  accent: string;
  disabled?: boolean;
}) {
  const base = 'inline-flex items-center justify-center gap-2 text-sm font-medium px-4 py-2 rounded-lg w-full sm:w-auto disabled:opacity-60';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || disabled}
      className={variant === 'primary' ? `${base} text-white` : `${base} border border-gray-200 text-gray-700 bg-white hover:bg-gray-50`}
      style={variant === 'primary' ? { background: accent } : undefined}
    >
      {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

function Note({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'amber' }) {
  return (
    <p className={`text-sm rounded-lg px-3 py-2 ${tone === 'amber' ? 'bg-amber-50 text-amber-900' : 'bg-gray-50 text-gray-600'}`}>
      {children}
    </p>
  );
}

export function MetaConnectionWizard({ focus }: { focus: ChannelId }) {
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const [health, setHealth] = useState<MetaHealth | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pickPage, setPickPage] = useState<string | null>(null);
  const [pickCatalog, setPickCatalog] = useState<string | null>(null);

  const accent = CHANNELS[focus].color === '#25D366' ? '#0F7A3D' : CHANNELS[focus].color;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const h = await getMetaHealth();
      setHealth(h);
      setLastFetch(Date.now());
    } catch (e: any) {
      setError(e?.message || 'No pudimos revisar la conexión');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Regreso de Meta después de conectar o reconectar: aviso que se queda hasta cerrarlo
  const [result, setResult] = useState<null | { tone: 'ok' | 'warn' | 'error'; title: string; text?: string }>(null);
  useEffect(() => {
    const connected = params.get('connected');
    const err = params.get('error');
    if (!connected && !err) return;
    const who = params.get('user');
    const pagesCount = Number(params.get('pages') ?? '-1');
    if (connected === 'true') {
      setResult(
        pagesCount === 0
          ? {
              tone: 'warn',
              title: `Conectaste tu cuenta de Facebook${who ? ` (${who})` : ''}, pero sin páginas`,
              text: 'No compartiste ninguna página con Xokly. Toca “Reconectar” y, en la ventana de Meta, entra a “Editar acceso” y marca la página de tu tienda.',
            }
          : {
              tone: 'ok',
              title: `¡Listo! Vinculaste tu cuenta de Facebook${who ? ` (${who})` : ''} con éxito`,
              text: pagesCount > 0 ? `Compartiste ${pagesCount} página${pagesCount > 1 ? 's' : ''}. Revisa abajo qué falta.` : undefined,
            },
      );
    } else if (err === 'cancelled') {
      setResult({ tone: 'warn', title: 'Cancelaste la conexión con Facebook', text: 'Cuando quieras, vuelve a intentarlo.' });
    } else if (err === 'plan_limit') {
      setResult({ tone: 'error', title: 'Tu plan ya no permite más cuentas de Facebook' });
    } else if (err) {
      setResult({ tone: 'error', title: 'No se pudo conectar con Facebook', text: params.get('message') || 'Intenta de nuevo.' });
    }
    const keep = new URLSearchParams();
    ['red', 'tab'].forEach((k) => params.get(k) && keep.set(k, params.get(k)!));
    setParams(keep, { replace: true });
    // Facebook agrega "#_=_" al regresar
    if (window.location.hash === '#_=_') history.replaceState(null, '', window.location.pathname + window.location.search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resultBanner = result && (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
        result.tone === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : result.tone === 'warn' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-red-50 border-red-200 text-red-900'
      }`}
    >
      {result.tone === 'ok' ? <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden /> : <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{result.title}</p>
        {result.text && <p className="text-sm mt-0.5 opacity-90">{result.text}</p>}
      </div>
      <button type="button" onClick={() => setResult(null)} aria-label="Cerrar aviso" className="p-1 -m-1 opacity-70 hover:opacity-100">
        <X className="w-4 h-4" />
      </button>
    </div>
  );

  const run = async (key: string, fn: () => Promise<unknown>, okMsg?: string) => {
    setBusy(key);
    try {
      await fn();
      if (okMsg) showToast('success', okMsg);
      await load();
    } catch (e: any) {
      showToast('error', e?.message || 'Algo salió mal. Intenta de nuevo.');
    } finally {
      setBusy(null);
    }
  };

  const connect = () =>
    run('connect', async () => {
      const { authUrl } = await initFacebookOAuth('/canales');
      window.location.href = authUrl;
    });

  const steps = useMemo<ChecklistStep[]>(() => {
    if (!health) return [];
    const s = health.steps;
    const activePage = s.pagina.pagesAvailable?.find((p) => p.isActive);
    const accountName = s.facebook.accountName || 'tu cuenta';

    // 1 · Facebook
    const fb = s.facebook;
    const fbStep: ChecklistStep = {
      key: 'facebook',
      title: 'Cuenta de Facebook',
      icon: <ChannelGlyph channel="facebook" size="sm" />,
      status: fb.status,
      highlighted: focus === 'facebook',
      summary:
        fb.reason === 'not_connected'
          ? 'Sin conectar'
          : fb.reason === 'data_access_expired'
            ? `Meta pide confirmar el acceso de ${accountName}`
            : fb.reason === 'data_access_expiring'
              ? `Confirma el acceso antes del ${fmtDate(fb.dataAccessExpiresAt)}`
              : fb.reason === 'token_invalid'
                ? 'La conexión se perdió'
                : `Conectada con ${accountName}`,
      body:
        fb.status === 'ok' ? (
          <div className="space-y-3">
            <Note>Todo bien. Si cambias de cuenta o de contraseña en Facebook, vuelve aquí y reconecta.</Note>
            <Btn variant="secondary" accent={accent} onClick={connect} busy={busy === 'connect'}>Reconectar</Btn>
          </div>
        ) : (
          <div className="space-y-3">
            <Note tone={fb.reason === 'not_connected' ? 'gray' : 'amber'}>
              {fb.reason === 'not_connected' && 'Conecta la cuenta de Facebook que administra la página de tu tienda.'}
              {fb.reason === 'data_access_expired' &&
                `Por seguridad, Meta pide confirmar el acceso cada 90 días (venció el ${fmtDate(fb.dataAccessExpiresAt)}). Tu página y tus productos no cambian: solo inicia sesión con ${accountName} y acepta.`}
              {fb.reason === 'data_access_expiring' &&
                `Por seguridad, Meta pide confirmar el acceso cada 90 días. Hazlo antes del ${fmtDate(fb.dataAccessExpiresAt)} para no perder la conexión.`}
              {fb.reason === 'token_invalid' &&
                'Facebook cerró la conexión (por ejemplo, si cambiaste la contraseña o quitaste permisos). Vuelve a conectar; lo que ya elegiste se conserva.'}
            </Note>
            <Btn accent={accent} onClick={connect} busy={busy === 'connect'}>
              {fb.reason === 'not_connected' ? 'Conectar Facebook' : 'Reconectar Facebook'}
            </Btn>
          </div>
        ),
    };

    // 2 · Página
    const pg = s.pagina;
    const pages = pg.pagesAvailable || [];
    const choosingPage = pg.reason === 'no_active_page' || pickPage !== null;
    const pageStep: ChecklistStep = {
      key: 'pagina',
      title: 'Página de Facebook',
      status: pg.status,
      highlighted: focus === 'facebook',
      summary:
        pg.status === 'pending' ? 'Primero conecta Facebook' : pg.status === 'ok' ? pg.pageName : pg.reason === 'no_pages' ? 'Tu cuenta no administra páginas' : 'Elige la página de tu tienda',
      body:
        pg.status === 'pending' ? null : pg.reason === 'no_pages' ? (
          <div className="space-y-3">
            <HelpSteps
              accent={accent}
              steps={[
                { text: 'La cuenta conectada no administra ninguna página de Facebook.' },
                { text: 'Pide a quien administra la página de la tienda que te dé acceso completo, o conecta con su cuenta.' },
              ]}
            />
            <Btn accent={accent} onClick={connect} busy={busy === 'connect'}>Conectar otra cuenta</Btn>
          </div>
        ) : choosingPage ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">¿Cuál es la página de tu tienda?</p>
            <div className="space-y-2" role="radiogroup">
              {pages.map((p) => {
                const value = pickPage ?? activePage?.pageId ?? null;
                return (
                  <label key={p.pageId} className="flex items-center gap-3 px-3 py-2.5 rounded-lg border border-gray-200 cursor-pointer has-[:checked]:border-gray-400">
                    <input type="radio" name="page" checked={value === p.pageId} onChange={() => setPickPage(p.pageId)} style={{ accentColor: accent }} />
                    <span className="text-sm text-gray-800">{p.pageName}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Btn
                accent={accent}
                disabled={!pickPage || pickPage === activePage?.pageId}
                busy={busy === 'page'}
                onClick={() =>
                  run(
                    'page',
                    async () => {
                      const next = pages.find((p) => p.pageId === pickPage)!;
                      if (activePage) await toggleFacebookPage(activePage.accountId, activePage.pageId, false);
                      await toggleFacebookPage(next.accountId, next.pageId, true);
                      setPickPage(null);
                    },
                    'Página guardada.',
                  )
                }
              >
                Usar esta página
              </Btn>
              {activePage && <Btn variant="secondary" accent={accent} onClick={() => setPickPage(null)}>Cancelar</Btn>}
            </div>
          </div>
        ) : pg.status === 'ok' ? (
          <div className="space-y-3">
            <Note>Tus productos se publican en la tienda de esta página.</Note>
            {pages.length > 1 && (
              <Btn variant="secondary" accent={accent} onClick={() => setPickPage(activePage?.pageId ?? null)}>Cambiar de página</Btn>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <Note tone="amber">No pudimos abrir esta página con el acceso guardado. Reconecta Facebook con una cuenta que la administre.</Note>
            <Btn accent={accent} onClick={connect} busy={busy === 'connect'}>Reconectar Facebook</Btn>
          </div>
        ),
    };

    // 3 · Instagram
    const ig = s.instagram;
    const igStep: ChecklistStep = {
      key: 'instagram',
      title: 'Instagram',
      icon: <ChannelGlyph channel="instagram" size="sm" />,
      status: ig.status,
      highlighted: focus === 'instagram',
      summary:
        ig.status === 'ok'
          ? `@${ig.username} ligado`
          : ig.status === 'pending'
            ? 'Primero elige tu página'
            : ig.reason === 'permission_not_enabled'
              ? 'Xokly está activando Instagram'
              : ig.reason === 'needs_reconnect'
                ? 'Falta dar permiso de Instagram'
                : 'Liga tu Instagram a la página',
      body:
        ig.status === 'ok' ? (
          <Note>Instagram usa el mismo catálogo que Facebook. Desde Canales eliges qué productos salen en cada red.</Note>
        ) : ig.status === 'pending' ? null : ig.reason === 'permission_not_enabled' ? (
          <Note>Estamos terminando de activar Instagram para las tiendas. No tienes que hacer nada; aquí verás cuando esté listo.</Note>
        ) : ig.reason === 'needs_reconnect' ? (
          <div className="space-y-3">
            <Note>Para ver tu Instagram necesitamos un permiso más. Reconecta Facebook y acepta Instagram en la ventana de Meta. Lo que ya elegiste se conserva.</Note>
            <Btn accent={accent} onClick={connect} busy={busy === 'connect'}>Reconectar y dar permiso</Btn>
          </div>
        ) : (
          <div className="space-y-4">
            <HelpSteps
              accent={accent}
              steps={[
                {
                  text: (
                    <>
                      En la app de Instagram, pasa tu cuenta a <b>profesional</b> y elige <b>Empresa</b>. Lo encuentras en Configuración, en la parte de tipo de cuenta. Si ya es de empresa, sigue al paso 2.
                    </>
                  ),
                },
                {
                  text: (
                    <>
                      Liga tu Instagram con la página <b>{s.pagina.pageName}</b>: en Meta Business Suite entra a Configuración → Cuentas de Instagram → Conectar. Usa la cuenta de Facebook que administra la página.
                    </>
                  ),
                  link: { href: META_SETTINGS_URL, label: 'Abrir Meta Business Suite' },
                },
                { text: 'Regresa aquí y toca “Ya lo hice, revisar”.' },
              ]}
            />
            <Btn
              accent={accent}
              busy={busy === 'ig'}
              onClick={() =>
                run('ig', async () => {
                  if (!activePage) return;
                  const r = await refreshInstagram(activePage.accountId, activePage.pageId);
                  showToast(r.linked ? 'success' : 'info', r.linked ? `¡Listo! @${r.username} quedó ligado.` : 'Todavía no vemos tu Instagram ligado. Revisa el paso 2 y vuelve a intentar.');
                })
              }
            >
              <RefreshCw className="w-4 h-4" aria-hidden /> Ya lo hice, revisar
            </Btn>
          </div>
        ),
    };

    // 4 · Catálogo
    const cat = s.catalogo;
    const catalogs = cat.catalogsAvailable || [];
    const catalogPicker = (
      <div className="space-y-3">
        {catalogs.length > 0 && (
          <div className="space-y-2" role="radiogroup">
            {catalogs.map((c) => {
              const value = pickCatalog ?? cat.catalogId ?? null;
              return (
                <label key={c.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg border border-gray-200 cursor-pointer has-[:checked]:border-gray-400">
                  <input type="radio" name="catalog" checked={value === c.id} onChange={() => setPickCatalog(c.id)} style={{ accentColor: accent }} />
                  <span className="text-sm text-gray-800 break-all">{c.name}</span>
                </label>
              );
            })}
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-2">
          {catalogs.length > 0 && (
            <Btn
              accent={accent}
              disabled={!pickCatalog || pickCatalog === cat.catalogId}
              busy={busy === 'catalog'}
              onClick={() =>
                run(
                  'catalog',
                  async () => {
                    if (!activePage || !pickCatalog) return;
                    await selectPageCatalog(activePage.accountId, activePage.pageId, pickCatalog);
                    setPickCatalog(null);
                  },
                  'Catálogo guardado.',
                )
              }
            >
              Usar este catálogo
            </Btn>
          )}
          <Btn
            variant="secondary"
            accent={accent}
            busy={busy === 'catalogs'}
            onClick={() =>
              run('catalogs', async () => {
                if (activePage) await refreshPageCatalogs(activePage.accountId, activePage.pageId);
              })
            }
          >
            Buscar catálogos nuevos
          </Btn>
        </div>
      </div>
    );
    const catStep: ChecklistStep = {
      key: 'catalogo',
      title: 'Catálogo de productos',
      status: cat.status,
      highlighted: focus === 'facebook' || focus === 'instagram',
      summary:
        cat.status === 'pending'
          ? 'Primero elige tu página'
          : cat.catalogName
            ? `${cat.catalogName} · ${cat.productCount ?? 0} productos`
            : cat.reason === 'no_catalogs'
              ? 'Tu página no tiene catálogo'
              : 'Elige el catálogo de tu tienda',
      body:
        cat.status === 'pending' ? null : cat.reason === 'no_catalogs' ? (
          <div className="space-y-4">
            <HelpSteps
              accent={accent}
              steps={[
                { text: 'Abre el Administrador de ventas de Meta.', link: { href: COMMERCE_URL, label: 'Abrir Administrador de ventas' } },
                { text: <>Crea un catálogo de <b>comercio electrónico</b> con el nombre de tu tienda.</> },
                { text: 'Regresa aquí y toca “Buscar catálogos nuevos”.' },
              ]}
            />
            {catalogPicker}
          </div>
        ) : cat.status === 'ok' ? (
          <div className="space-y-3">
            <Note>Aquí se suben tus productos para Facebook e Instagram.</Note>
            {catalogs.length > 1 && catalogPicker}
          </div>
        ) : (
          <div className="space-y-3">
            <Note tone="amber">
              {cat.reason === 'name_mismatch' && (
                <>Este catálogo se llama <b>“{cat.catalogName}”</b>. Si no es el de tu tienda, elige otro. Lo ya publicado se queda en el anterior; al sincronizar se sube al nuevo.</>
              )}
              {cat.reason === 'no_catalog_selected' && 'Elige el catálogo donde se van a subir tus productos.'}
              {cat.reason === 'catalog_unreachable' && 'No pudimos abrir el catálogo guardado. Elige otro o busca de nuevo.'}
            </Note>
            {catalogPicker}
          </div>
        ),
    };

    // 5 · WhatsApp
    const wa = s.whatsapp;
    const waStep: ChecklistStep = {
      key: 'whatsapp',
      title: 'WhatsApp para avisos de pedido',
      icon: <ChannelGlyph channel="whatsapp" size="sm" />,
      status: wa.status,
      highlighted: focus === 'whatsapp',
      summary:
        wa.status === 'ok' || wa.status === 'warning'
          ? `${wa.mode === 'propio' ? 'Tu número' : 'Número de Xokly'} ${wa.number ?? ''} · calidad ${QUALITY[wa.quality ?? ''] ?? 'sin dato'}`
          : 'Lo configura Xokly',
      body:
        wa.status === 'ok' || wa.status === 'warning' ? (
          <div className="space-y-3">
            {wa.reason === 'order_template_missing' && <Note tone="amber">El mensaje de “nuevo pedido” no está aprobado por Meta. Xokly lo está revisando.</Note>}
            {wa.reason === 'low_quality' && <Note tone="amber">Meta bajó la calidad del número; evita mandar mensajes que la gente no espera.</Note>}
            <Note>
              {wa.mode === 'propio'
                ? `Los avisos salen de tu número, como “${wa.verifiedName ?? ''}”.`
                : `Los avisos de pedido salen del número de Xokly y tus clientas lo ven como “${wa.verifiedName ?? 'Xokly'}”. Más adelante podrás conectar tu propio número en un plan superior.`}
            </Note>
          </div>
        ) : (
          <Note>Xokly todavía no tiene listo WhatsApp para tu tienda. No tienes que hacer nada.</Note>
        ),
    };

    return [fbStep, pageStep, igStep, catStep, waStep];
  }, [health, focus, busy, pickPage, pickCatalog, accent]);

  if (!health) {
    return (
      <div className="space-y-3">
      {resultBanner}
      <section className="bg-white rounded-xl border border-gray-200 p-6">
        {loading || (!error && !health) ? (
          <div className="space-y-3 animate-pulse" aria-label="Revisando la conexión">
            <div className="h-4 w-48 rounded bg-gray-100" />
            <div className="h-2 w-full rounded bg-gray-100" />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 w-full rounded bg-gray-50" />
            ))}
          </div>
        ) : (
          <div className="text-center space-y-3">
            <p className="font-medium text-gray-900">No pudimos revisar la conexión</p>
            <p className="text-sm text-gray-500">{error}</p>
            <Btn accent={accent} onClick={() => void load()}>Reintentar</Btn>
          </div>
        )}
      </section>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {resultBanner}
      <SetupChecklist
      title="Conexión con Meta"
      subtitle="Facebook, Instagram y WhatsApp usan la misma conexión."
      accent={accent}
      steps={steps}
      right={<RefreshButton loading={loading} lastFetch={lastFetch} onRefresh={load} />}
      />
    </div>
  );
}

export type { StepStatus };
