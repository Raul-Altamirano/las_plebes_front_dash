// src/app/pages/StudioPage.tsx — MOCKUP
// Estudio de contenido (Marketing › Estudio): elegir producto, armar con una plantilla
// y ver cómo queda en cada red antes de publicar. Datos de ejemplo; no publica nada.
//
// Reglas reales de la API ya reflejadas:
// - IG historias: sin stickers de link → el texto va impreso en la imagen;
//   sin colaboradores ni ubicación (sí etiquetar personas).
// - TikTok: no hay historias por API; reels/videos van como borrador a la app.
import { useState, type ReactNode } from 'react';
import { Upload, Check, ChevronLeft } from 'lucide-react';

type Format = 'historia' | 'reel' | 'post';
type Template = 'precio' | 'promo' | 'nuevo' | 'ultimas' | 'tallas';
type Network = 'ig' | 'fb' | 'tiktok';

const PRODUCTS = [
  { name: 'Bota vaquera', badge: 'Nuevo ingreso' },
  { name: 'Botín de piel', badge: 'En promo' },
  { name: 'Bota texana', badge: '' },
  { name: 'Bota de agujeta', badge: '' },
];

const FORMATS: { id: Format; label: string; ratio: string }[] = [
  { id: 'historia', label: 'Historia', ratio: '9:16' },
  { id: 'reel', label: 'Reel', ratio: '9:16' },
  { id: 'post', label: 'Publicación', ratio: '4:5' },
];

const TEMPLATES: { id: Template; label: string; chip: string; chipClass: string }[] = [
  { id: 'precio', label: 'Producto con precio', chip: 'PRECIO', chipClass: 'bg-white text-neutral-900' },
  { id: 'promo', label: 'Promo o cupón', chip: '-15%', chipClass: 'bg-pink-600 text-white' },
  { id: 'nuevo', label: 'Nuevo ingreso', chip: 'NUEVO', chipClass: 'bg-amber-200 text-neutral-900' },
  { id: 'ultimas', label: 'Últimas piezas', chip: 'QUEDAN 2', chipClass: 'bg-red-700 text-white' },
  { id: 'tallas', label: 'Lista de tallas', chip: '23·24·25', chipClass: 'bg-white text-neutral-900' },
];

const NETWORKS: { id: Network; label: string }[] = [
  { id: 'ig', label: 'Instagram' },
  { id: 'fb', label: 'Facebook' },
  { id: 'tiktok', label: 'TikTok' },
];

const STEPS = ['Elegir', 'Armar', 'Vista previa', 'Publicar'];

function SectionTitle({ n, children }: { n: number; children: ReactNode }) {
  return (
    <h3 className="text-xs font-bold tracking-wide text-gray-500 uppercase">
      {n} · {children}
    </h3>
  );
}

export default function StudioPage() {
  const [prod, setProd] = useState(0);
  const [fmt, setFmt] = useState<Format>('historia');
  const [tpl, setTpl] = useState<Template>('precio');
  const [net, setNet] = useState<Network>('ig');
  const [step, setStep] = useState(0); // solo móvil

  const isStory = fmt === 'historia';
  const name = PRODUCTS[prod].name;
  const headline =
    tpl === 'promo' ? '-15% con PLEBES15'
    : tpl === 'nuevo' ? `Recién llegó: ${name}`
    : tpl === 'ultimas' ? `Últimas piezas: ${name}`
    : tpl === 'tallas' ? `${name} · tallas disponibles`
    : name;

  const account = net === 'fb' ? 'Envíos de volón pin pón' : 'norestealp';
  const warn = net === 'tiktok';
  const note =
    net === 'tiktok'
      ? isStory
        ? 'TikTok no publica historias por su API. Cámbialo a Reel para mandarlo como borrador a tu app.'
        : 'Se manda como borrador a tu app de TikTok; ahí le pones música y lo publicas.'
      : net === 'fb'
        ? 'Se publica en la página Envíos de volón pin pón.'
        : isStory
          ? 'Instagram no deja poner stickers de link por API: por eso el precio y el “Pídelo por WhatsApp” van dentro de la imagen.'
          : 'Se publica en @norestealp.';

  // ── Bloques (se reusan en escritorio y en los pasos de móvil) ──
  const pick = (
    <section className="bg-white border border-gray-200 rounded-xl p-4 space-y-2.5">
      <SectionTitle n={1}>Qué publicar</SectionTitle>
      {PRODUCTS.map((p, i) => (
        <button
          key={p.name}
          type="button"
          onClick={() => setProd(i)}
          className={`w-full flex items-center gap-3 min-h-[60px] px-2.5 py-2 rounded-lg border text-left ${
            prod === i ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-gray-100 hover:bg-gray-50'
          }`}
        >
          <span className="w-11 h-11 rounded-md bg-gray-200 shrink-0" />
          <span className="min-w-0 flex flex-col gap-1">
            <span className="text-sm font-semibold text-gray-900">{p.name}</span>
            {p.badge && (
              <span className="self-start text-[11px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                {p.badge}
              </span>
            )}
          </span>
        </button>
      ))}
      <button
        type="button"
        className="w-full min-h-[44px] rounded-lg border border-dashed border-gray-400 text-sm font-semibold text-gray-700 flex items-center justify-center gap-2"
      >
        <Upload className="w-4 h-4" /> Subir foto o video
      </button>
    </section>
  );

  const formatPicker = (
    <div className="space-y-2">
      <p className="text-sm font-semibold">Formato</p>
      <div role="group" aria-label="Formato" className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFmt(f.id)}
            aria-pressed={fmt === f.id}
            className={`flex-1 min-h-[44px] rounded-lg text-sm font-semibold ${
              fmt === f.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            {f.label} <span className="font-normal text-gray-500">{f.ratio}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const templatePicker = (
    <div className="space-y-2">
      <p className="text-sm font-semibold">Plantilla</p>
      <div className="flex lg:grid lg:grid-cols-5 gap-2 overflow-x-auto -mr-4 pr-4 lg:mr-0 lg:pr-0">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTpl(t.id)}
            aria-pressed={tpl === t.id}
            className={`shrink-0 w-[104px] lg:w-auto flex flex-col gap-2 p-2 rounded-xl border-2 text-left bg-white ${
              tpl === t.id ? 'border-emerald-600' : 'border-gray-200'
            }`}
          >
            <span className="h-14 rounded-md bg-neutral-900 flex items-end p-1.5 overflow-hidden">
              <span className={`text-[9px] font-extrabold px-1 py-0.5 rounded whitespace-nowrap ${t.chipClass}`}>{t.chip}</span>
            </span>
            <span className="text-xs font-semibold text-gray-900 leading-tight">{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const fields = (
    <div className="grid grid-cols-2 gap-3">
      <label className="col-span-2 flex flex-col gap-1.5 text-sm font-semibold">
        Texto principal
        <input
          key={headline}
          defaultValue={headline}
          className="min-h-[44px] border border-gray-200 rounded-lg px-3 text-sm font-normal"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Precio
        <input placeholder="$0.00" className="min-h-[44px] border border-gray-200 rounded-lg px-3 text-sm font-normal" />
      </label>
      {tpl === 'promo' && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Cupón
          <input defaultValue="PLEBES15" className="min-h-[44px] border border-gray-200 rounded-lg px-3 text-sm font-normal" />
        </label>
      )}
      <label className="col-span-2 flex items-center gap-2.5 min-h-[44px] text-sm">
        <input type="checkbox" defaultChecked className="w-[18px] h-[18px] accent-emerald-700" />
        Agregar “Pídelo por WhatsApp” dentro de la imagen
      </label>
    </div>
  );

  const destinations = (
    <div className="space-y-3">
      <p className="text-sm font-semibold">Publicar en</p>
      <div className="flex flex-wrap gap-2">
        {[
          { label: 'Instagram', on: true },
          { label: 'Facebook', on: true },
          { label: `TikTok · ${isStory ? 'no tiene historias' : 'como borrador'}`, on: false },
        ].map((d) => (
          <span
            key={d.label}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full border text-[13px] font-semibold ${
              d.on ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-gray-50 text-gray-600 border-gray-200'
            }`}
          >
            {d.on && <Check className="w-3.5 h-3.5" />}
            {d.label}
          </span>
        ))}
      </div>
      <p className="text-sm font-semibold pt-1">
        Etiquetas <span className="font-normal text-gray-500">(Instagram)</span>
      </p>
      {[
        { label: 'Personas', ok: true, note: 'Se puede etiquetar a otras cuentas' },
        { label: 'Colaboradores', ok: !isStory, note: isStory ? 'Instagram no lo permite en historias' : 'Hasta 3 cuentas' },
        { label: 'Ubicación', ok: !isStory, note: isStory ? 'Instagram no lo permite en historias' : 'Disponible' },
      ].map((g) => (
        <div key={g.label} className="flex items-center gap-3 min-h-[40px] text-sm">
          <span className={`w-36 shrink-0 font-medium ${g.ok ? 'text-gray-900' : 'text-gray-400'}`}>{g.label}</span>
          <span className={`text-[13px] ${g.ok ? 'text-emerald-700' : 'text-gray-500'}`}>{g.note}</span>
        </div>
      ))}
    </div>
  );

  const preview = (
    <section className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col items-center gap-3.5">
      <div className="self-stretch">
        <SectionTitle n={3}>Vista previa</SectionTitle>
      </div>
      <div role="group" aria-label="Red" className="self-stretch flex gap-1.5">
        {NETWORKS.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => setNet(n.id)}
            aria-pressed={net === n.id}
            className={`flex-1 min-h-[40px] rounded-full border text-[13px] font-semibold ${
              net === n.id ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-200'
            }`}
          >
            {n.label}
          </button>
        ))}
      </div>

      <div
        className={`relative w-[240px] lg:w-[270px] rounded-2xl overflow-hidden bg-neutral-800 ${
          fmt === 'post' ? 'aspect-[4/5]' : 'aspect-[9/16]'
        }`}
      >
        <div className="absolute inset-0 flex items-center justify-center text-[13px] text-neutral-400">
          Foto del producto
        </div>
        {isStory && <div className="absolute top-2.5 inset-x-2.5 h-[3px] rounded bg-white/85" />}
        <div className="absolute top-5 left-3 right-3 flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-pink-600 border-2 border-white shrink-0" />
          <span className="text-xs font-semibold text-white truncate">{account}</span>
        </div>
        <div className="absolute inset-x-0 bottom-0 px-4 pt-10 pb-4 bg-gradient-to-b from-transparent via-black/70 to-black/90 flex flex-col gap-1.5">
          {tpl === 'nuevo' && (
            <span className="self-start text-[11px] font-extrabold tracking-widest bg-amber-200 text-neutral-900 px-2 py-0.5 rounded">
              RECIÉN LLEGÓ
            </span>
          )}
          {tpl === 'promo' && (
            <>
              <span className="text-[44px] leading-none font-extrabold text-white">-15%</span>
              <span className="text-[13px] text-neutral-100">
                con <b>PLEBES15</b> · hasta [FECHA]
              </span>
            </>
          )}
          {tpl === 'ultimas' && (
            <span className="self-start text-[11px] font-extrabold tracking-wide bg-red-700 text-white px-2 py-0.5 rounded">
              QUEDAN 2 EN TALLA 24
            </span>
          )}
          <span className="text-lg font-bold text-white">{name}</span>
          {tpl === 'tallas' && (
            <>
              <span className="text-xs text-neutral-200">Tallas disponibles</span>
              <span className="flex gap-1.5">
                {['23', '24', '25', '26'].map((t) => (
                  <span key={t} className="min-w-[34px] h-[30px] inline-flex items-center justify-center rounded-md bg-white text-neutral-900 text-[13px] font-bold">
                    {t}
                  </span>
                ))}
              </span>
            </>
          )}
          {tpl !== 'promo' && <span className="text-base font-semibold text-pink-200">[PRECIO]</span>}
          <span className="self-start mt-1 text-xs font-bold bg-white text-neutral-900 px-3 py-1.5 rounded-full">
            Pídelo por WhatsApp
          </span>
        </div>
      </div>

      <p
        className={`self-stretch rounded-lg px-3 py-2.5 text-[13px] leading-relaxed ${
          warn ? 'bg-orange-50 text-orange-900' : 'bg-gray-100 text-gray-700'
        }`}
      >
        {note}
      </p>
    </section>
  );

  const actions = (
    <div className="flex gap-2.5">
      <button
        type="button"
        disabled
        className="min-h-[44px] px-4 rounded-lg border border-gray-200 bg-white text-sm font-semibold text-gray-500"
      >
        Programar · Pronto
      </button>
      <button type="button" className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-sm font-semibold">
        Publicar ahora
      </button>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-28 lg:pb-10">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[260px]">
          <h2 className="text-xl font-semibold text-gray-900">Estudio</h2>
          <p className="text-sm text-gray-500">
            Arma una historia, reel o publicación y mira cómo se verá en cada red antes de publicarla.
          </p>
        </div>
        <span className="text-[11px] font-medium px-2 py-1 rounded-full bg-amber-100 text-amber-800">
          Mockup · datos de ejemplo
        </span>
        <div className="hidden lg:block">{actions}</div>
      </div>

      {/* ── Escritorio: 3 columnas ── */}
      <div className="hidden lg:flex gap-5 items-start">
        <div className="w-[280px] shrink-0">{pick}</div>
        <section className="flex-1 min-w-0 bg-white border border-gray-200 rounded-xl p-5 space-y-5">
          <SectionTitle n={2}>Armar</SectionTitle>
          {formatPicker}
          {templatePicker}
          {fields}
          <div className="border-t border-gray-100 pt-4">{destinations}</div>
        </section>
        <div className="w-[340px] shrink-0">{preview}</div>
      </div>

      {/* ── Móvil: por pasos ── */}
      <div className="lg:hidden space-y-4">
        <div className="flex gap-1.5">
          {STEPS.map((s, i) => (
            <button key={s} type="button" onClick={() => setStep(i)} className="flex-1 flex flex-col gap-1.5 text-left">
              <span className={`h-1 rounded ${i <= step ? 'bg-emerald-700' : 'bg-gray-200'}`} />
              <span className={`text-[11px] ${i === step ? 'font-bold text-emerald-700' : 'font-medium text-gray-500'}`}>{s}</span>
            </button>
          ))}
        </div>

        {step === 0 && pick}
        {step === 1 && (
          <section className="bg-white border border-gray-200 rounded-xl p-4 space-y-5">
            {formatPicker}
            {templatePicker}
            {fields}
          </section>
        )}
        {step === 2 && (
          <>
            {preview}
            <div className="bg-white border border-gray-200 rounded-xl p-4">{templatePicker}</div>
          </>
        )}
        {step === 3 && (
          <section className="bg-white border border-gray-200 rounded-xl p-4">{destinations}</section>
        )}

        <div className="fixed inset-x-0 bottom-0 z-30 bg-white border-t border-gray-200 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] flex gap-2.5">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className="flex-1 min-h-[48px] rounded-xl border border-gray-200 bg-white text-[15px] font-semibold text-gray-700 disabled:opacity-40 flex items-center justify-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" /> Atrás
          </button>
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            className="flex-[2] min-h-[48px] rounded-xl bg-emerald-700 text-white text-[15px] font-semibold"
          >
            {step < STEPS.length - 1 ? `Siguiente: ${STEPS[step + 1]}` : 'Publicar ahora'}
          </button>
        </div>
      </div>
    </div>
  );
}
