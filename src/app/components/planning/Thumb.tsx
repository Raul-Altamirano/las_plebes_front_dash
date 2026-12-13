// Miniatura de producto para Planeación (para no confundir modelos con nombres parecidos).
import { useState } from "react";
import { ImageOff } from "lucide-react";

export function Thumb({ url, alt, size = 44 }: { url?: string | null; alt?: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  const box = { width: size, height: size };
  if (!url || broken) {
    return (
      <div style={box} className="rounded-md bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0" title="Sin foto">
        <ImageOff className="w-4 h-4 text-gray-400" />
      </div>
    );
  }
  return (
    <img src={url} alt={alt ?? ""} loading="lazy" onError={() => setBroken(true)} style={box}
      className="rounded-md object-cover border border-gray-200 bg-white shrink-0" />
  );
}

export function ColorDot({ hex, name }: { hex?: string | null; name?: string | null }) {
  if (!name) return <span className="text-gray-400">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      {hex && <span className="w-3 h-3 rounded-full border border-gray-300 shrink-0" style={{ background: hex }} />}
      {name}
    </span>
  );
}
