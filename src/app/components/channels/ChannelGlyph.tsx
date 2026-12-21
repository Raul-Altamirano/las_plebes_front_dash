// Ícono de cada red: cuadro con el color de la red + pictograma.
// Se usa junto al nombre para que el cambio de red no dependa solo del color.
import { Camera, MessageCircle, Music2, LayoutGrid } from 'lucide-react';
import { CHANNELS, ALL_VIEW, type ChannelView } from '../../mockups/channels.mock';

const SIZES = {
  sm: { box: 'w-5 h-5 rounded', icon: 'w-3 h-3', text: 'text-[11px]' },
  md: { box: 'w-7 h-7 rounded-md', icon: 'w-4 h-4', text: 'text-sm' },
  lg: { box: 'w-10 h-10 rounded-lg', icon: 'w-5 h-5', text: 'text-lg' },
};

export function ChannelGlyph({ channel, size = 'md' }: { channel: ChannelView; size?: keyof typeof SIZES }) {
  const s = SIZES[size];
  const bg =
    channel === 'all'
      ? ALL_VIEW.color
      : channel === 'instagram'
        ? 'linear-gradient(135deg,#FEDA75 0%,#FA7E1E 25%,#D62976 55%,#962FBF 80%,#4F5BD5 100%)'
        : CHANNELS[channel].color;

  return (
    <span
      aria-hidden
      className={`${s.box} inline-flex items-center justify-center text-white shrink-0`}
      style={{ background: bg }}
    >
      {channel === 'all' && <LayoutGrid className={s.icon} />}
      {channel === 'facebook' && <span className={`${s.text} font-black leading-none -mb-px`}>f</span>}
      {channel === 'instagram' && <Camera className={s.icon} />}
      {channel === 'whatsapp' && <MessageCircle className={s.icon} />}
      {channel === 'tiktok' && <Music2 className={s.icon} />}
    </span>
  );
}
