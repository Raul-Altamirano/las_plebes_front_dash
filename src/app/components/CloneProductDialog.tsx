// Clonar un producto: el backend crea la copia (borrador, stock 0) con SKU nuevo
// y, si se pide, copia las fotos en R2 para que el clon sea dueño de las suyas.
import { getSkuPrefix } from "../../api/store";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Checkbox } from "./ui/checkbox";
import { getNextSku } from "../../api/products";
import { useProductsStore } from "../store/ProductsContext";
import { useAudit } from "../store/AuditContext";
import { useToast } from "../store/ToastContext";
import type { Product } from "../types/product";

const SKU_RE = /^[A-Z]{2,6}-\d{5}-\d{2,4}-\d{2,4}$/;

interface CloneProductDialogProps {
  product: Product | null; // null = cerrado
  onClose: () => void;
}

export function CloneProductDialog({ product, onClose }: CloneProductDialogProps) {
  const navigate = useNavigate();
  const { cloneProduct } = useProductsStore();
  const { auditLog } = useAudit();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [skuLoading, setSkuLoading] = useState(false);
  const [withImages, setWithImages] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const photoCount =
    (product?.colorGroups ?? []).reduce((n, g) => n + (g.images?.length ?? 0), 0) +
    (product?.images?.length ?? 0);

  // Al abrir: nombre "(Copia)" y el siguiente SKU libre (editable)
  useEffect(() => {
    if (!product) return;
    setName(`${product.name} (Copia)`);
    setSku("");
    setWithImages(true);
    setError(null);
    setSkuLoading(true);
    let cancelled = false;
    getNextSku()
      .then(({ sku: next }) => { if (!cancelled) setSku(next); })
      .catch(() => { if (!cancelled) setError("No se pudo calcular el siguiente SKU; escríbelo a mano."); })
      .finally(() => { if (!cancelled) setSkuLoading(false); });
    return () => { cancelled = true; };
  }, [product]);

  const skuValid = SKU_RE.test(sku);

  const handleClone = async () => {
    if (!product || !skuValid || saving) return;
    setSaving(true);
    setError(null);
    try {
      const { product: created, photos } = await cloneProduct(product.id, {
        sku,
        name: name.trim() || undefined,
        withImages: withImages && photoCount > 0,
      });
      auditLog({
        action: "PRODUCT_CLONED",
        entity: { type: "product", id: created.id, label: created.name },
        metadata: { sourceProductId: product.id, sourceProductName: product.name, sku: created.sku, ...photos },
      });
      const photoMsg = !withImages || photoCount === 0
        ? "sin fotos"
        : photos.failed > 0
          ? `${photos.copied} foto(s) copiadas, ${photos.failed} no se pudieron copiar`
          : `${photos.copied} foto(s) copiadas`;
      showToast("success", `Producto clonado como ${created.sku} (${photoMsg}). Quedó en borrador.`);
      onClose();
      navigate(`/products/${created.id}/edit`);
    } catch (err) {
      const e = err as { status?: number; message?: string };
      setError(e?.message || "No se pudo clonar el producto");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!product} onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Clonar producto</DialogTitle>
          <DialogDescription>
            La copia queda en borrador y con stock 0. Las variantes conservan tallas y colores con el SKU nuevo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="space-y-1">
            <Label htmlFor="clone-name">Nombre</Label>
            <Input id="clone-name" value={name} onChange={(e) => setName(e.target.value)} disabled={saving} />
          </div>

          <div className="space-y-1">
            <Label htmlFor="clone-sku">SKU</Label>
            <Input
              id="clone-sku"
              value={sku}
              placeholder={skuLoading ? "Calculando…" : `${getSkuPrefix()}-00001-01-01`}
              onChange={(e) => setSku(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))}
              disabled={saving}
            />
            <p className={`text-xs ${sku && !skuValid ? "text-red-600" : "text-gray-500"}`}>
              {skuLoading
                ? "Calculando el siguiente SKU libre…"
                : sku && !skuValid
                  ? `Formato: ${getSkuPrefix()}-00001-01-01`
                  : "Es el siguiente libre; puedes cambiarlo."}
            </p>
          </div>

          <label className="flex items-start gap-2 text-sm">
            <Checkbox
              checked={withImages && photoCount > 0}
              onCheckedChange={(v) => setWithImages(v === true)}
              disabled={saving || photoCount === 0}
            />
            <span>
              Copiar fotos {photoCount > 0 ? `(${photoCount})` : "(este producto no tiene)"}
              <span className="block text-xs text-gray-500">
                Se hace una copia de cada foto para el clon; borrar fotos en uno no afecta al otro.
              </span>
            </span>
          </label>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleClone} disabled={!skuValid || saving || skuLoading}>
            {saving ? (<><Loader2 className="w-4 h-4 animate-spin mr-2" />Clonando…</>) : "Clonar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
