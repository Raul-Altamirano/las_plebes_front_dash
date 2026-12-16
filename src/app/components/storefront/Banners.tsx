// Banners: la lista con su estado, el editor, activar, y el espacio del home donde salen.
import { useState } from "react";
import { ArrowLeft, CalendarDays, Copy, Image as ImageIcon, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { useStorefront } from "../../store/StorefrontContext";
import { useToast } from "../../store/ToastContext";
import { ConfirmDialog } from "../ConfirmDialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { selectCls } from "../planning/CatalogPickers";
import { useSlotDialogs, type Edit } from "./BlockEditors";
import { DeviceToggle, LayoutIcon, LayoutPreview, type Device } from "./LayoutPreview";
import {
  BANNER_STATE, LAYOUTS, bannerDates, emptyBanner, frameLabel, isDated,
  type Banner, type BannerBlock, type BannerDraft, type BannerState, type Frame, type Layout, type Slot,
} from "../../types/storefront";

const ORDER: BannerState[] = ["live", "noSpace", "waiting", "scheduled", "off", "expired"];
const layoutLabel = (l: Layout) => LAYOUTS.find((x) => x.value === l)!.label;
const missingPhotos = (b: { slots: (Slot | null)[] }) => b.slots.filter((s) => !s).length;

export function StateBadge({ state }: { state: BannerState }) {
  const s = BANNER_STATE[state];
  return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${s.tone}`}>{s.label}</span>;
}

// ── Pestaña Banners ───────────────────────────────────────────────────────────
export function BannersTab({ canManage }: { canManage: boolean }) {
  const { banners, spaces, bannersStatus, bannersError, refreshBanners, editing, openBanner, editBanner, turnOffBanner, removeBanner } = useStorefront();
  const { showToast } = useToast();
  const [activating, setActivating] = useState<Banner | null>(null);
  const [removing, setRemoving] = useState<Banner | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (id: string, fn: () => Promise<void>, ok: string) => {
    setBusy(id);
    try { await fn(); showToast("success", ok); } catch (e: any) { showToast("error", e?.message ?? "No se pudo. Intenta de nuevo."); } finally { setBusy(null); }
  };

  const activate = activating && <ActivateDialog key={activating.id} banner={activating} onClose={() => setActivating(null)} />;
  if (editing && canManage) return <>
    <BannerForm draft={editing} onActivate={(id) => setActivating({ ...(editing as Banner), id })} />
    {activate}
  </>;

  const list = [...banners].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600 max-w-xl">Sale uno a la vez en cada espacio. Los que tienen fechas entran y se quitan solos, y después regresa el de siempre.</p>
        {canManage && <Button type="button" onClick={() => openBanner(emptyBanner())}><Plus className="w-4 h-4 mr-1" />Nuevo banner</Button>}
      </div>
      {bannersError && <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{bannersError} <button type="button" className="underline font-medium" onClick={() => void refreshBanners()}>Reintentar</button></div>}
      {!banners.length && !bannersError && (
        <p className="py-12 text-center text-sm text-gray-500 bg-white border border-gray-200 rounded-lg">{bannersStatus === "success" ? "Todavía no tienes banners." : "Cargando banners…"}</p>
      )}
      <ul className="space-y-3">
        {list.map((b) => {
          const space = spaces.find((s) => s.id === b.spaceId);
          const missing = missingPhotos(b);
          const details = [layoutLabel(b.layout), missing ? (missing === 1 ? "falta 1 foto" : `faltan ${missing} fotos`) : "", bannerDates(b) || "Sin fechas", b.active && spaces.length > 1 && space ? space.name : ""].filter(Boolean);
          return (
            <li key={b.id} className={`bg-white border rounded-lg p-3 flex flex-col md:flex-row md:items-center gap-4 ${b.state === "live" ? "border-emerald-500" : "border-gray-200"}`}>
              <div className="w-full md:w-56 shrink-0" aria-hidden="true"><LayoutPreview layout={b.layout} slots={b.slots} device="desktop" /></div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-medium text-gray-900 break-words">{b.name}</p><StateBadge state={b.state} /></div>
                <p className="text-xs text-gray-500">{details.join(" · ")}</p>
                {b.state === "noSpace" && <p className="text-xs text-amber-700">{space && !space.visible ? `"${space.name}" está apagado en el home.` : "Su espacio todavía no está publicado en el home."}</p>}
              </div>
              {canManage && (
                <div className="flex flex-wrap items-center gap-1">
                  {b.active && b.state !== "expired"
                    ? <Button type="button" size="sm" variant="outline" disabled={busy === b.id} onClick={() => void run(b.id, () => turnOffBanner(b.id), `"${b.name}" ya no sale en la tienda`)}><Power className="w-4 h-4 mr-1" />Apagar</Button>
                    : <Button type="button" size="sm" disabled={busy === b.id} onClick={() => setActivating(b)}><Power className="w-4 h-4 mr-1" />Activar</Button>}
                  <Button type="button" size="sm" variant="ghost" aria-label={`Editar ${b.name}`} title="Editar" onClick={() => openBanner(b)}><Pencil className="w-4 h-4" /></Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={`Duplicar ${b.name}`} title="Duplicar" onClick={() => editBanner({ name: `${b.name.slice(0, 52)} (copia)`, layout: b.layout, title: b.title, slots: b.slots, startsAt: b.startsAt, endsAt: b.endsAt })}><Copy className="w-4 h-4" /></Button>
                  <Button type="button" size="sm" variant="ghost" aria-label={`Borrar ${b.name}`} title="Borrar" disabled={busy === b.id} onClick={() => setRemoving(b)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {activate}
      <ConfirmDialog isOpen={!!removing} title={`¿Borrar "${removing?.name}"?`} confirmLabel="Borrar" variant="destructive"
        message={removing?.state === "live" ? "Está en la tienda en este momento: se quita de inmediato. No se puede recuperar." : "No se puede recuperar. Si solo no lo quieres en la tienda, apágalo."}
        onCancel={() => setRemoving(null)} onConfirm={() => { const b = removing!; setRemoving(null); void run(b.id, () => removeBanner(b.id), `"${b.name}" se borró`); }} />
    </div>
  );
}

// ── Activar ───────────────────────────────────────────────────────────────────
export function ActivateDialog({ banner, spaceId, onClose }: { banner: Banner; spaceId?: string; onClose: () => void }) {
  const { banners, spaces, activateBanner, openBanner } = useStorefront();
  const { showToast } = useToast();
  const [chosen, setChosen] = useState(() => [spaceId, banner.spaceId].find((id) => spaces.some((s) => s.id === id)) ?? spaces[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const space = spaces.find((s) => s.id === chosen);
  const rest = banners.filter((b) => b.active && b.spaceId === chosen && b.id !== banner.id);
  const normal = rest.find((b) => !isDated(b));
  const covering = rest.find((b) => isDated(b) && b.state === "live");

  const pending = !!space && (!space.published || !space.visible);
  const what = isDated(banner)
    ? `Sale ${bannerDates(banner).replace(/^./, (c) => c.toLowerCase())}. ${normal ? `El resto del tiempo se ve "${normal.name}".` : "El resto del tiempo ese espacio no se ve."}`
    : `${covering ? `Sale cuando termine "${covering.name}".` : pending ? "" : "Sale en la tienda de inmediato."}${normal ? ` "${normal.name}" se apaga.` : ""}`;
  const where = !spaces.length ? "Va debajo del carrusel principal." : space && !space.published ? "Su espacio todavía no está publicado: se verá cuando publiques el home." : space && !space.visible ? "Ese espacio está apagado en el home: se verá cuando lo prendas y publiques." : "";

  const go = async () => {
    setBusy(true); setError(null);
    try { await activateBanner(banner.id, chosen || undefined); openBanner(null); showToast("success", `"${banner.name}" quedó activo`); onClose(); }
    catch (e: any) { setError(e?.message ?? "No se pudo activar. Intenta de nuevo."); setBusy(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>¿Activar "{banner.name}"?</DialogTitle><DialogDescription>{`${what} ${where}`.trim()}</DialogDescription></DialogHeader>
        {spaces.length > 1 && (
          <div className="space-y-1">
            <Label htmlFor="banner-space">¿En qué espacio del home?</Label>
            <select id="banner-space" className={selectCls} value={chosen} disabled={busy} onChange={(e) => { setChosen(e.target.value); setError(null); }}>
              {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button><Button type="button" disabled={busy} onClick={() => void go()}>{busy ? "Activando…" : "Activar"}</Button></div>
      </DialogContent>
    </Dialog>
  );
}

// ── Crear o editar ────────────────────────────────────────────────────────────
function BannerForm({ draft, onActivate }: { draft: BannerDraft; onActivate: (id: string) => void }) {
  const { editingDirty, editBanner, openBanner, saveBanner, banners } = useStorefront();
  const { showToast } = useToast();
  const [device, setDevice] = useState<Device>("desktop");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [pendingLayout, setPendingLayout] = useState<Layout | null>(null);
  const saved = banners.find((b) => b.id === draft.id);
  const active = !!saved?.active;
  const filled = draft.slots.filter(Boolean).length;
  const frame: Frame = draft.layout === 1 ? "wide" : "tall";
  const set = (patch: Partial<BannerDraft>) => { setError(null); editBanner({ ...draft, ...patch }); };
  const dialogs = useSlotDialogs({
    get: (i) => draft.slots[i] ?? null, frame, name: (i) => (draft.layout === 1 ? "Foto del banner" : `Foto ${i + 1}`),
    put: (i, s) => set({ slots: draft.slots.map((x, k) => (k === i ? s : x)) }),
  });
  const applyLayout = (layout: Layout) => {
    // Las fotos que ya pusiste se acomodan en los primeros huecos
    const kept = draft.slots.filter((s): s is Slot => !!s);
    set({ layout, slots: Array.from({ length: layout }, (_, i) => kept[i] ?? null) });
    setPendingLayout(null);
  };

  const save = async (thenActivate: boolean) => {
    if (!draft.name.trim()) return setError("Ponle nombre al banner.");
    if (!filled) return setError("Agrega al menos una foto.");
    const missing = missingPhotos(draft);
    if (thenActivate && missing) return setError(`Para activarlo le ${missing === 1 ? "falta 1 foto" : `faltan ${missing} fotos`}.`);
    setBusy(true); setError(null);
    try {
      if (!draft.id || editingDirty) {
        const id = await saveBanner(draft);
        if (thenActivate) { openBanner({ ...draft, id, rev: draft.id ? (draft.rev ?? 1) + 1 : 1 }); onActivate(id); }
        else { openBanner(null); showToast("success", saved?.state === "live" ? "Listo, ya se ve en la tienda" : `"${draft.name.trim()}" se guardó`); }
      } else if (thenActivate) onActivate(draft.id);
    } catch (e: any) { setError(e?.message ?? "No se pudo guardar. Intenta de nuevo."); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5 bg-white border border-gray-200 rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" disabled={busy} onClick={() => (editingDirty ? setLeaving(true) : openBanner(null))} className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"><ArrowLeft className="w-4 h-4" />Todos los banners</button>
        <DeviceToggle device={device} onChange={setDevice} />
      </div>
      <div className="max-w-sm space-y-1">
        <Label htmlFor="banner-name">Nombre</Label>
        <Input id="banner-name" value={draft.name} maxLength={60} placeholder="Navidad 2026" onChange={(e) => set({ name: e.target.value })} />
        <p className="text-xs text-gray-500">Solo lo ves tú.</p>
      </div>

      <fieldset className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <legend className="sr-only">Formato</legend>
        {LAYOUTS.map((l) => (
          <button key={l.value} type="button" aria-pressed={draft.layout === l.value}
            onClick={() => { if (l.value === draft.layout) return; if (filled > l.value) setPendingLayout(l.value); else applyLayout(l.value); }}
            className={`rounded-lg border p-3 text-left ${draft.layout === l.value ? "border-emerald-600 bg-emerald-50 text-emerald-700" : "border-gray-200 text-gray-400 hover:border-gray-400"}`}>
            <LayoutIcon layout={l.value} />
            <span className="block mt-2 text-sm font-medium text-gray-900">{l.label}</span>
            <span className="block text-xs text-gray-500">{l.help}</span>
          </button>
        ))}
      </fieldset>

      <LayoutPreview layout={draft.layout} slots={draft.slots} device={device} onPick={dialogs.open} />
      <p className="text-xs text-gray-500">
        Medida sugerida: {draft.layout === 1 ? `${frameLabel("wide")} en compu y ${frameLabel("tall")} en celular` : `${frameLabel("tall")} cada foto`}.
        {draft.layout > 1 && " En celular se deslizan con el dedo."}
      </p>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="space-y-1"><Label htmlFor="banner-title">Título en la tienda (opcional)</Label><Input id="banner-title" value={draft.title} maxLength={80} placeholder="Promos de diciembre" onChange={(e) => set({ title: e.target.value })} /></div>
        <div className="space-y-1"><Label htmlFor="banner-from">Se muestra desde (opcional)</Label><Input id="banner-from" type="date" value={draft.startsAt ?? ""} max={draft.endsAt ?? undefined} onChange={(e) => set({ startsAt: e.target.value || null })} /></div>
        <div className="space-y-1"><Label htmlFor="banner-to">Hasta (opcional)</Label><Input id="banner-to" type="date" value={draft.endsAt ?? ""} min={draft.startsAt ?? undefined} onChange={(e) => set({ endsAt: e.target.value || null })} /></div>
      </div>
      <p className="text-xs text-gray-500 flex items-center gap-1"><CalendarDays className="w-4 h-4 shrink-0" />Sin fechas se queda hasta que actives otro. Con fechas sale solo esos días.</p>

      {error && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-4">
        {active ? (
          <>
            {saved?.state === "live" && <p className="mr-auto text-sm text-amber-700">Está en la tienda: al guardar, las clientas ven el cambio.</p>}
            <Button type="button" disabled={busy || !editingDirty} onClick={() => void save(false)}>{busy ? "Guardando…" : "Guardar cambios"}</Button>
          </>
        ) : (
          <>
            <Button type="button" variant="outline" disabled={busy || (!!draft.id && !editingDirty)} onClick={() => void save(false)}>{busy ? "Guardando…" : "Guardar apagado"}</Button>
            <Button type="button" disabled={busy} onClick={() => void save(true)}>Guardar y activar</Button>
          </>
        )}
      </div>

      {dialogs.node}
      <ConfirmDialog isOpen={leaving} title="Tienes cambios sin guardar" message="Si sales, se pierden." confirmLabel="Salir sin guardar" variant="destructive" onCancel={() => setLeaving(false)} onConfirm={() => { setLeaving(false); openBanner(null); }} />
      <ConfirmDialog isOpen={pendingLayout !== null} title="Este formato lleva menos fotos" confirmLabel="Cambiar formato"
        message={`Se ${pendingLayout === 1 ? "queda la primera foto" : `quedan las primeras ${pendingLayout} fotos`} y se ${filled - (pendingLayout ?? 0) === 1 ? "quita la última" : `quitan las últimas ${filled - (pendingLayout ?? 0)}`}.`}
        onCancel={() => setPendingLayout(null)} onConfirm={() => pendingLayout && applyLayout(pendingLayout)} />
    </div>
  );
}

// ── Espacio de banner dentro del home ─────────────────────────────────────────
export function spaceInfo(id: string, banners: Banner[]) {
  const here = banners.filter((b) => b.active && b.spaceId === id && b.state !== "expired");
  const now = here.find((b) => b.state === "live") ?? here.find((b) => b.state === "noSpace");
  if (now) return `Banner: ${now.name}`;
  const next = here.find((b) => b.state === "scheduled");
  return next ? `Programado: ${next.name}` : "Sin banner activo: no se ve en la tienda";
}

export function SpaceEditor({ block, onChange, canManage, device, onManage }: Edit<BannerBlock> & { device: Device; onManage: () => void }) {
  const { banners, spaces, openBanner, editingDirty } = useStorefront();
  const [activating, setActivating] = useState<Banner | null>(null);
  const known = spaces.some((s) => s.id === block.id);
  const here = banners.filter((b) => b.active && b.spaceId === block.id && b.state !== "expired").sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
  const others = banners.filter((b) => !here.includes(b) && b.state !== "expired");
  const now = here.find((b) => b.state === "live") ?? here.find((b) => b.state === "noSpace");

  return (
    <div className="space-y-4">
      <div className="max-w-sm space-y-1">
        <Label htmlFor={`n-${block.id}`}>Nombre del espacio</Label>
        <Input id={`n-${block.id}`} value={block.name} maxLength={60} disabled={!canManage} onChange={(e) => onChange({ ...block, name: e.target.value })} />
        <p className="text-xs text-gray-500">Solo lo ves tú.</p>
      </div>
      {now ? <LayoutPreview layout={now.layout} slots={now.slots} device={device} /> : (
        <div className="py-8 text-center text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg">
          <ImageIcon className="w-6 h-6 mx-auto mb-1 text-gray-400" />
          {known ? "Aquí no hay banner en este momento." : "Guarda el borrador y después escoge qué banner va aquí."}
        </div>
      )}
      {here.length > 0 && (
        <ul className="text-sm divide-y divide-gray-100 border border-gray-200 rounded-lg">
          {here.map((b) => <li key={b.id} className="flex flex-wrap items-center gap-2 px-3 py-2"><span className="font-medium text-gray-900">{b.name}</span><StateBadge state={b.state} /><span className="text-xs text-gray-500">{bannerDates(b)}</span></li>)}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {canManage && known && others.length > 0 && (
          <select aria-label="Poner otro banner aquí" className={`${selectCls} max-w-xs`} value="" onChange={(e) => setActivating(banners.find((b) => b.id === e.target.value) ?? null)}>
            <option value="">Poner otro banner aquí…</option>
            {others.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
        {canManage && known && !editingDirty && <Button type="button" variant="outline" onClick={() => { openBanner(emptyBanner()); onManage(); }}><Plus className="w-4 h-4 mr-1" />Nuevo banner</Button>}
        <Button type="button" variant="ghost" onClick={onManage}>Ver todos los banners</Button>
      </div>
      {activating && <ActivateDialog key={activating.id} banner={activating} spaceId={block.id} onClose={() => setActivating(null)} />}
    </div>
  );
}
