// Tienda: qué secciones lleva el home, en qué orden y con qué fotos, y los banners.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, ChevronDown, Diamond, Image as ImageIcon, LayoutTemplate, ShoppingBag, SquareStack, Trash2 } from "lucide-react";
import { useStorefront } from "../store/StorefrontContext";
import { useStoreSettings } from "../store/StoreSettingsContext";
import { useAuth } from "../store/AuthContext";
import { useToast } from "../store/ToastContext";
import { useEnsureLoaded } from "../hooks/useEnsureLoaded";
import { RefreshButton } from "../components/RefreshButton";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Button } from "../components/ui/button";
import { Switch } from "../components/ui/switch";
import { HeroEditor, ProductsEditor } from "../components/storefront/BlockEditors";
import { BannersTab, SpaceEditor, spaceInfo } from "../components/storefront/Banners";
import { CollectionsEditor } from "../components/storefront/CollectionsEditor";
import { StoreSettingsTab } from "../components/storefront/StoreSettingsTab";
import { DeviceToggle, type Device } from "../components/storefront/LayoutPreview";
import { MAX_BLOCKS, SECTION_LABEL, newId, type Banner, type Block } from "../types/storefront";

const ICON = { hero: SquareStack, banner: ImageIcon, collections: Diamond, products: ShoppingBag, section: LayoutTemplate } as const;

function blockName(b: Block) {
  if (b.type === "hero") return "Carrusel principal";
  if (b.type === "section") return SECTION_LABEL[b.key];
  if (b.type === "banner") return b.name || "Espacio de banner";
  if (b.type === "collections") return b.title || "Colecciones";
  return b.title || "Fila de productos";
}

function blockInfo(b: Block, banners: Banner[]) {
  if (b.type === "hero") return b.slots.length ? `${b.slots.length} fotos` : "Con las fotos que ya trae la tienda";
  if (b.type === "section") return "Sección fija de la tienda";
  if (b.type === "banner") return spaceInfo(b.id, banners);
  if (b.type === "collections") return b.items.length ? b.items.map((i) => i.name || "Sin nombre").join(", ") : "Con las que ya trae la tienda";
  return b.items.length ? `${b.items.length} ${b.items.length === 1 ? "producto" : "productos"}` : b.id === "destacados" ? "Con los destacados que ya trae la tienda" : "Sin productos";
}

const dateTime = (d: string) => new Date(d).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function StorefrontHomePage() {
  const { home, blocks, dirty, status, error, lastFetch, refresh, ensureLoaded, setBlocks, save, publish, discard, banners, bannersStatus, ensureBanners, refreshBanners, editingDirty } = useStorefront();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const settings = useStoreSettings();
  useEnsureLoaded(ensureLoaded, ensureBanners, settings.ensureLoaded);
  const [params, setParams] = useSearchParams();
  const wanted = params.get("tab");
  const tab = wanted === "banners" || wanted === "datos" ? wanted : "home";
  const setTab = (t: "home" | "banners" | "datos") => setParams(t === "home" ? {} : { tab: t }, { replace: true });
  const canManage = hasPermission("promo:update");
  const [open, setOpen] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [busy, setBusy] = useState<"save" | "publish" | "discard" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | "refresh" | "discard" | "publish" | { remove: string }>(null);

  // El aviso de lo que falta se quita en cuanto cambias algo
  useEffect(() => { if (dirty) setProblem(null); }, [blocks, dirty]);

  const change = (b: Block) => setBlocks((prev) => prev.map((x) => (x.id === b.id ? b : x)));
  const move = (i: number, d: -1 | 1) => setBlocks((prev) => { const n = [...prev]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const add = (b: Block) => {
    // Lo nuevo entra justo debajo del carrusel principal, que es donde se ve
    setBlocks((prev) => { const at = prev.findIndex((x) => x.type === "hero") + 1; return [...prev.slice(0, at), b, ...prev.slice(at)]; });
    setOpen(b.id);
  };

  const run = async (kind: "save" | "publish" | "discard", fn: () => Promise<unknown>, ok: string) => {
    setBusy(kind); setProblem(null);
    try { await fn(); showToast("success", ok); }
    catch (e: any) {
      setProblem(e?.message ?? "No se pudo. Intenta de nuevo.");
      const first = e?.details?.problems?.find((p: any) => p.blockId);
      if (first) setOpen(first.blockId);
    }
    finally { setBusy(null); }
  };

  const state = dirty ? "Cambios sin guardar" : home?.hasChanges ? "Borrador guardado, falta publicar" : home?.publishedAt ? "Publicado" : "Todavía no publicas nada: la tienda sigue como está";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Tienda</h1>
          <p className="text-sm text-gray-500">Escoge qué ve la clienta al entrar, y los datos de tu tienda.</p>
        </div>
        <RefreshButton status={tab === "datos" ? settings.status : tab === "banners" ? bannersStatus : status} lastFetch={tab === "datos" ? settings.lastFetch : lastFetch}
          onRefresh={() => (tab === "banners" ? refreshBanners() : (tab === "datos" ? settings.dirty : dirty) ? setConfirm("refresh") : tab === "datos" ? settings.refresh() : refresh())} />
      </div>

      <div className="flex gap-1 border-b border-gray-200" role="tablist" aria-label="Tienda">
        {([["home", "Home", dirty], ["banners", "Banners", editingDirty], ["datos", "Mi tienda", settings.dirty]] as const).map(([k, label, pending]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`px-4 py-2 text-sm border-b-2 -mb-px inline-flex items-center gap-2 ${tab === k ? "border-emerald-600 text-emerald-700 font-medium" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
            {label}{pending && <span className="w-2 h-2 rounded-full bg-amber-500" title="Cambios sin guardar" />}
          </button>
        ))}
      </div>

      {tab === "banners" && <BannersTab canManage={canManage} />}
      {tab === "datos" && <StoreSettingsTab canManage={canManage} />}
      {tab === "home" && <>

      {status === "error" && (
        <div className="flex items-center gap-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
          {error}<button type="button" onClick={() => void refresh()} className="underline font-medium">Reintentar</button>
        </div>
      )}
      {status === "loading" && !home && <p className="text-sm text-gray-500">Cargando el home…</p>}

      {home && (
        <>
          <div className="sticky top-[76px] sm:top-[80px] z-20 -mx-4 sm:mx-0 px-4 py-3 bg-white border-y sm:border sm:rounded-lg border-gray-200 flex flex-wrap items-center gap-3">
            <div className="mr-auto min-w-0">
              <p className="text-sm font-medium text-gray-900 flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full shrink-0 ${dirty || home.hasChanges ? "bg-amber-500" : home.publishedAt ? "bg-emerald-500" : "bg-gray-300"}`} />{state}
              </p>
              {home.publishedAt && <p className="text-xs text-gray-500">Última publicación: {dateTime(home.publishedAt)}</p>}
            </div>
            <DeviceToggle device={device} onChange={setDevice} />
            {canManage && (
              <div className="flex gap-2">
                {(dirty || home.hasChanges) && <Button type="button" variant="ghost" disabled={!!busy} onClick={() => setConfirm("discard")}>Descartar</Button>}
                <Button type="button" variant="outline" disabled={!!busy || !dirty} onClick={() => void run("save", save, "Borrador guardado")}>{busy === "save" ? "Guardando…" : "Guardar borrador"}</Button>
                <Button type="button" disabled={!!busy || (!dirty && !home.hasChanges)} onClick={() => setConfirm("publish")}>{busy === "publish" ? "Publicando…" : "Publicar"}</Button>
              </div>
            )}
          </div>

          {problem && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{problem}</p>}

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" disabled={blocks.length >= MAX_BLOCKS} onClick={() => add({ id: newId(), type: "banner", enabled: true, name: blocks.some((b) => b.type === "banner") ? "Otro banner" : "Banner principal" })}><ImageIcon className="w-4 h-4 mr-1" />Agregar espacio de banner</Button>
              <Button type="button" variant="outline" disabled={blocks.length >= MAX_BLOCKS} onClick={() => add({ id: newId(), type: "products", enabled: true, title: blocks.some((b) => b.type === "products" && b.title === "Más vendidos") ? "Recomendados" : "Más vendidos", items: [] })}><ShoppingBag className="w-4 h-4 mr-1" />Agregar fila de productos</Button>
            </div>
          )}

          <ol className="space-y-3">
            {blocks.map((b, i) => {
              const Icon = ICON[b.type];
              const editable = b.type !== "section";
              const isOpen = open === b.id && editable;
              return (
                <li key={b.id} className={`bg-white border rounded-lg ${isOpen ? "border-emerald-500" : "border-gray-200"}`}>
                  <div className="flex items-center gap-2 p-3">
                    <button type="button" disabled={!editable} aria-expanded={editable ? isOpen : undefined} onClick={() => setOpen(isOpen ? null : b.id)} className="flex items-center gap-3 min-w-0 flex-1 text-left">
                      <Icon className={`w-5 h-5 shrink-0 ${b.enabled ? "text-gray-700" : "text-gray-300"}`} />
                      <span className="min-w-0">
                        <span className={`block text-sm font-medium truncate ${b.enabled ? "text-gray-900" : "text-gray-400"}`}>{blockName(b)}</span>
                        <span className="block text-xs text-gray-500 truncate">{b.enabled ? blockInfo(b, banners) : "Apagada"}</span>
                      </span>
                      {editable && <ChevronDown className={`w-4 h-4 ml-auto text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />}
                    </button>
                    {canManage && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${blockName(b)}`} className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                        <button type="button" disabled={i === blocks.length - 1} onClick={() => move(i, 1)} aria-label={`Bajar ${blockName(b)}`} className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
                        {(b.type === "banner" || (b.type === "products" && b.id !== "destacados")) && <button type="button" onClick={() => setConfirm({ remove: b.id })} aria-label={`Quitar ${blockName(b)}`} className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100"><Trash2 className="w-4 h-4" /></button>}
                        <Switch checked={b.enabled} onCheckedChange={(enabled) => change({ ...b, enabled })} aria-label={`Mostrar ${blockName(b)}`} className="ml-1" />
                      </div>
                    )}
                  </div>
                  {isOpen && (
                    <div className="border-t border-gray-100 p-4">
                      {b.type === "hero" && <HeroEditor block={b} onChange={change} canManage={canManage} />}
                      {b.type === "banner" && <SpaceEditor block={b} onChange={change} canManage={canManage} device={device} onManage={() => setTab("banners")} />}
                      {b.type === "collections" && <CollectionsEditor block={b} onChange={change} canManage={canManage} />}
                      {b.type === "products" && <ProductsEditor block={b} onChange={change} canManage={canManage} />}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
      </>}

      <ConfirmDialog isOpen={confirm === "publish"} title="¿Publicar en la tienda?" message="Las clientas verán el home como lo dejaste aquí en menos de un minuto." confirmLabel="Publicar"
        onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); void run("publish", publish, "El home ya está publicado"); }} />
      <ConfirmDialog isOpen={confirm === "discard"} title="¿Descartar los cambios?" message={home?.publishedAt ? "El borrador regresa a lo que está publicado." : "El borrador regresa a como empezó."} confirmLabel="Descartar" variant="destructive"
        onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); void run("discard", discard, "Cambios descartados"); }} />
      <ConfirmDialog isOpen={confirm === "refresh"} title="Tienes cambios sin guardar" message="Si actualizas, se pierden y se carga lo último guardado." confirmLabel="Actualizar de todos modos" variant="destructive"
        onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); void (tab === "datos" ? settings.refresh() : refresh()); }} />
      <ConfirmDialog isOpen={typeof confirm === "object" && confirm !== null} title="¿Quitar esta sección?" message="Se quita del borrador. Si solo quieres esconderla, apágala. Los banners no se borran." confirmLabel="Quitar" variant="destructive"
        onCancel={() => setConfirm(null)} onConfirm={() => { if (confirm && typeof confirm === "object") { const id = confirm.remove; setBlocks((p) => p.filter((b) => b.id !== id)); } setConfirm(null); }} />
    </div>
  );
}
