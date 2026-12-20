// Selector de red. En desktop es un control segmentado; en móvil, pastillas que se deslizan.
import { CHANNELS, CHANNEL_ORDER, ALL_VIEW, type ChannelView, type ChannelId } from '../../mockups/channels.mock';
import { ChannelGlyph } from './ChannelGlyph';

type Props = {
  value: ChannelView;
  onChange: (v: ChannelView) => void;
  /** Redes que se ofrecen (p. ej. en Campañas no va WhatsApp como anuncio) */
  options?: ChannelId[];
  /** Puntito rojo si la red tiene errores */
  alerts?: Partial<Record<ChannelId, boolean>>;
  showAll?: boolean;
};

export function ChannelSwitcher({ value, onChange, options = CHANNEL_ORDER, alerts = {}, showAll = true }: Props) {
  const views: ChannelView[] = showAll ? ['all', ...options] : options;

  return (
    <div
      role="tablist"
      aria-label="Red social"
      className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="inline-flex gap-2 sm:gap-1 sm:p-1 sm:bg-white sm:border sm:border-gray-200 sm:rounded-xl">
        {views.map((v) => {
          const active = v === value;
          const def = v === 'all' ? ALL_VIEW : CHANNELS[v];
          return (
            <button
              key={v}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => onChange(v)}
              className={`relative flex items-center gap-2 whitespace-nowrap rounded-full sm:rounded-lg px-3 py-2 text-sm transition-colors border sm:border-0 ${
                active ? 'font-semibold' : 'text-gray-600 bg-white border-gray-200 hover:bg-gray-50'
              }`}
              style={active ? { background: def.tint, color: def.textColor, borderColor: def.color } : undefined}
            >
              <ChannelGlyph channel={v} size="sm" />
              {def.name}
              {v !== 'all' && alerts[v] && (
                <span className="w-2 h-2 rounded-full bg-red-500" aria-label="con errores" />
              )}
              {active && (
                <span
                  className="hidden sm:block absolute left-2 right-2 -bottom-1 h-0.5 rounded-full"
                  style={{ background: def.color }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
