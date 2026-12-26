// Tienda → Mi tienda: marca, contacto, redes y políticas.
import { useRef, useState, type ReactNode } from "react";
import { ExternalLink, Loader2, Upload } from "lucide-react";
import { getStore } from "../../../api/store";
import { uploadPhotos } from "../../../api/storefront.api";
import { useStoreSettings } from "../../store/StoreSettingsContext";
import { useToast } from "../../store/ToastContext";
import { POLICIES, POLICY_MAX, TAGLINE_MAX, readableOn, type SocialKey, type StoreSettings } from "../../types/storeSettings";
import { ConfirmDialog } from "../ConfirmDialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

const DEFAULT_COLOR = "#1c1917"; // el de la página cuando la tienda no escoge
const COLORS = ["#1c1917", "#8b4513", "#b91c1c", "#be185d", "#6d28d9", "#1d4ed8", "#0f766e", "#15803d", "#f2b705"];
const SOCIAL: { key: SocialKey; label: string }[] = [
  { key: "instagram", label: "Instagram" }, { key: "facebook", label: "Facebook" }, { key: "tiktok", label: "TikTok" },
];
/** Tiendas con página propia: todavía no leen estos datos. */
const OWN_SITE = new Set(["lasplebes"]);

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string | false; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-900 mb-1">{label}</label>
      {children}
      {error ? <p id={`${id}-msg`} role="alert" className="mt-1 text-sm text-red-700">{error}</p>
        : hint ? <p id={`${id}-msg`} className="mt-1 text-xs text-gray-500">{hint}</p> : null}
    </div>
  );
}

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="bg-white border border-gray-200 rounded-lg p-4 sm:p-5 space-y-4">
    <h2 className="text-base font-semibold text-gray-900">{title}</h2>
    {children}
  </section>
);

function Preview({ name, form }: { name: string; form: StoreSettings }) {
  const color = form.color ?? DEFAULT_COLOR;
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden bg-white" aria-label="Así se ve">
      <div className="h-12 px-4 flex items-center border-b border-gray-200">
        {form.logoUrl ? <img src={form.logoUrl} alt={name} className="h-7 max-w-[140px] object-contain" /> : <span className="font-bold text-gray-900 truncate">{name}</span>}
      </div>
      <div className="p-4 space-y-3">
        <p className="text-xl font-bold text-gray-900 leading-tight break-words">{form.tagline?.trim() || name}</p>
        <span className="inline-flex items-center h-10 px-5 rounded-full text-sm font-semibold" style={{ backgroundColor: color, color: readableOn(color) }}>Ver catálogo</span>
      </div>
    </div>
  );
}

export function StoreSettingsTab({ canManage }: { canManage: boolean }) {
  const { view, form, dirty, status, error, refresh, change, undo, save } = useStoreSettings();
  const { showToast } = useToast();
  const [busy, setBusy] = useState<"save" | "logo" | null>(null);
  const [problem, setProblem] = useState<{ field?: string; message: string } | null>(null);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const store = getStore();

  if (status === "error" && !form) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
        {error}<button type="button" onClick={() => void refresh()} className="underline font-medium">Reintentar</button>
      </div>
    );
  }
  if (!form || !view) return <p className="text-sm text-gray-500">Cargando los datos de tu tienda…</p>;

  const errorOf = (field: string) => problem?.field === field && problem.message;
  const props = (id: string, field: string) => ({ id, disabled: !canManage, "aria-invalid": !!errorOf(field), "aria-describedby": `${id}-msg` });
  const edit = (field: string, fn: (p: StoreSettings) => StoreSettings) => { if (problem?.field === field) setProblem(null); change(fn); };
  const color = form.color ?? DEFAULT_COLOR;
  const setColor = (c: string) => edit("color", (p) => ({ ...p, color: c }));

  const onSave = async () => {
    setBusy("save"); setProblem(null);
    try { await save(); showToast("success", "Guardado. En unos minutos se ve en tu tienda."); }
    catch (e: any) {
      setProblem({ field: e?.details?.field, message: e?.message ?? "No se pudo guardar. Intenta de nuevo." });
      const id = e?.details?.field && `ms-${String(e.details.field).split(".").pop()}`;
      if (id) requestAnimationFrame(() => document.getElementById(id)?.focus());
    }
    finally { setBusy(null); }
  };

  const onLogo = async (f?: File) => {
    if (!f) return;
    setBusy("logo"); setProblem(null);
    try { const [url] = await uploadPhotos([f]); change((p) => ({ ...p, logoUrl: url })); }
    catch (e: any) { setProblem({ field: "logoUrl", message: e?.message ?? "No se pudo subir el logo. Intenta de nuevo." }); }
    finally { setBusy(null); if (file.current) file.current.value = ""; }
  };

  const url = `https://${store.tenantId}.xokly.com.mx`;
  const ownSite = OWN_SITE.has(store.tenantId);

  return (
    <div className="space-y-4">
      <div className="sticky top-[76px] sm:top-[80px] z-20 -mx-4 sm:mx-0 px-4 py-3 bg-white border-y sm:border sm:rounded-lg border-gray-200 flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <p className="text-sm font-medium text-gray-900 flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full shrink-0 ${dirty ? "bg-amber-500" : view.revision ? "bg-emerald-500" : "bg-gray-300"}`} />
            {dirty ? "Cambios sin guardar" : view.revision ? "Guardado" : "Todavía no llenas estos datos"}
          </p>
          {!ownSite && <a href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-gray-500 underline inline-flex items-center gap-1 break-all">{url.replace("https://", "")}<ExternalLink className="w-3 h-3 shrink-0" /></a>}
        </div>
        {canManage && (
          <div className="flex gap-2">
            {dirty && <Button type="button" variant="ghost" disabled={!!busy} onClick={() => setConfirmUndo(true)}>Descartar</Button>}
            <Button type="button" disabled={!!busy || !dirty} onClick={() => void onSave()}>{busy === "save" ? "Guardando…" : "Guardar"}</Button>
          </div>
        )}
      </div>

      {ownSite && <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded px-3 py-2">{store.name} tiene su propia página, que todavía no usa estos datos. Lo que guardes aquí no cambia nada en ella.</p>}
      {problem && !problem.field && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{problem.message}</p>}

      <div className="grid gap-4 lg:grid-cols-[1fr_300px] lg:items-start">
        <div className="space-y-4 min-w-0">
          <Card title="Marca">
            <Field id="ms-logoUrl" label="Logo" hint="PNG o WebP sin fondo se ve mejor. Sin logo sale el nombre de la tienda." error={errorOf("logoUrl")}>
              <div className="flex flex-wrap items-center gap-3">
                {form.logoUrl && <img src={form.logoUrl} alt="Tu logo" className="h-14 max-w-[180px] object-contain border border-gray-200 rounded p-1" />}
                {canManage && <>
                  <Button id="ms-logoUrl" type="button" variant="outline" disabled={!!busy} onClick={() => file.current?.click()}>
                    {busy === "logo" ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Upload className="w-4 h-4 mr-1" />}{busy === "logo" ? "Subiendo…" : form.logoUrl ? "Cambiar" : "Subir logo"}
                  </Button>
                  {form.logoUrl && <Button type="button" variant="ghost" disabled={!!busy} onClick={() => edit("logoUrl", (p) => ({ ...p, logoUrl: null }))}>Quitar</Button>}
                  <input ref={file} type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={(e) => void onLogo(e.target.files?.[0])} />
                </>}
              </div>
            </Field>
            <Field id="ms-color" label="Color de los botones" error={errorOf("color")}>
              <div className="flex flex-wrap items-center gap-2">
                {COLORS.map((c) => (
                  <button key={c} type="button" disabled={!canManage} onClick={() => setColor(c)} aria-label={`Color ${c}`} aria-pressed={color === c}
                    className={`w-9 h-9 rounded-full border border-black/10 ${color === c ? "ring-2 ring-offset-2 ring-gray-900" : ""}`} style={{ backgroundColor: c }} />
                ))}
                <input {...props("ms-color", "color")} type="color" value={color} onChange={(e) => setColor(e.target.value)} title="Otro color" className="w-11 h-9 p-0.5 rounded border border-gray-300 bg-white" />
              </div>
            </Field>
            <Field id="ms-tagline" label="Frase de tu tienda" hint={`Sale en grande al entrar. ${(form.tagline ?? "").length} de ${TAGLINE_MAX}`} error={errorOf("tagline")}>
              <Input {...props("ms-tagline", "tagline")} maxLength={TAGLINE_MAX} value={form.tagline ?? ""} placeholder="Por ejemplo: Botas y sombreros del norte" onChange={(e) => edit("tagline", (p) => ({ ...p, tagline: e.target.value }))} />
            </Field>
          </Card>

          <Card title="Contacto">
            <Field id="ms-whatsapp" label="WhatsApp para pedidos" hint="10 dígitos. Aquí te llegan los pedidos de la página; sin número, el botón de pedir no sale." error={errorOf("contact.whatsapp")}>
              <Input {...props("ms-whatsapp", "contact.whatsapp")} type="tel" inputMode="tel" maxLength={25} value={form.contact.whatsapp ?? ""} placeholder="81 1234 5678" onChange={(e) => edit("contact.whatsapp", (p) => ({ ...p, contact: { ...p.contact, whatsapp: e.target.value } }))} />
            </Field>
            <Field id="ms-email" label="Correo" hint="Opcional. Se ve al pie de la página." error={errorOf("contact.email")}>
              <Input {...props("ms-email", "contact.email")} type="email" maxLength={120} value={form.contact.email ?? ""} placeholder="hola@mitienda.mx" onChange={(e) => edit("contact.email", (p) => ({ ...p, contact: { ...p.contact, email: e.target.value } }))} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              {SOCIAL.map(({ key, label }) => (
                <Field key={key} id={`ms-${key}`} label={label} error={errorOf(`social.${key}`)}>
                  <Input {...props(`ms-${key}`, `social.${key}`)} autoCapitalize="none" maxLength={200} value={form.social[key] ?? ""} placeholder="@mitienda o la liga" onChange={(e) => edit(`social.${key}`, (p) => ({ ...p, social: { ...p.social, [key]: e.target.value } }))} />
                </Field>
              ))}
            </div>
          </Card>

          <Card title="Políticas">
            <p className="text-sm text-gray-500">Solo salen en la página las que llenes.</p>
            {POLICIES.map(({ key, label, hint }) => (
              <Field key={key} id={`ms-${key}`} label={label} hint={hint} error={errorOf(`policies.${key}`)}>
                <Textarea {...props(`ms-${key}`, `policies.${key}`)} rows={4} maxLength={POLICY_MAX} className="min-h-24 max-h-80 overflow-y-auto" value={form.policies[key] ?? ""} onChange={(e) => edit(`policies.${key}`, (p) => ({ ...p, policies: { ...p.policies, [key]: e.target.value } }))} />
              </Field>
            ))}
          </Card>
        </div>

        <div className="order-first lg:order-none lg:sticky lg:top-[170px] space-y-2">
          <p className="text-sm font-medium text-gray-900">Así se ve</p>
          <Preview name={view.name} form={form} />
        </div>
      </div>

      <ConfirmDialog isOpen={confirmUndo} title="¿Descartar los cambios?" message="Los datos regresan a como estaban guardados." confirmLabel="Descartar" variant="destructive"
        onCancel={() => setConfirmUndo(false)} onConfirm={() => { setConfirmUndo(false); setProblem(null); undo(); }} />
    </div>
  );
}
