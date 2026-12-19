// Una foto dentro de su recuadro, igual que se verá en la tienda.
import { useState } from "react";
import { ImageOff } from "lucide-react";
import type { Fit } from "../../types/storefront";

interface Props { url: string; fit: Fit; posX: number; posY: number; alt?: string; className?: string; onSize?: (w: number, h: number) => void }

export function FramedPhoto({ url, fit, posX, posY, alt = "", className = "", onSize }: Props) {
  const [broken, setBroken] = useState<string | null>(null);
  if (broken === url) {
    return (
      <div className={`w-full h-full flex flex-col items-center justify-center gap-1 bg-gray-100 text-gray-400 text-xs ${className}`}>
        <ImageOff className="w-5 h-5" />No se pudo cargar
      </div>
    );
  }
  return (
    <div className={`relative w-full h-full overflow-hidden ${className}`}>
      {/* Foto completa: los lados se rellenan con la misma foto difuminada */}
      {fit === "contain" && <img src={url} alt="" aria-hidden draggable={false} className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-70" />}
      <img src={url} alt={alt} draggable={false} onError={() => setBroken(url)}
        onLoad={(e) => onSize?.(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
        className={`relative w-full h-full select-none ${fit === "contain" ? "object-contain" : "object-cover"}`}
        style={fit === "cover" ? { objectPosition: `${posX}% ${posY}%` } : undefined} />
    </div>
  );
}
