// Vista previa del PDF para proveedores: una pestaña por proveedor, nunca revuelto.
// El PDF lo arma la lambda (foto, modelo, color, talla y pares; sin costos ni marcas).
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Download, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { useToast } from "../../store/ToastContext";
import * as api from "../../services/restockApi";

export interface PdfOrderRef {
  id: string;
  folio: string;
  supplierName: string;
  /** Pares de encargos de este proveedor que todavía no están en el pedido */
  pendingPieces?: number;
}

export function PdfPreviewDialog({ orders, open, onClose }: { orders: PdfOrderRef[]; open: boolean; onClose: () => void }) {
  const { showToast } = useToast();
  const [current, setCurrent] = useState<string | null>(null);
  const [files, setFiles] = useState<Record<string, { name: string; blob: Blob; url: string }>>({});
  const [loading, setLoading] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const filesRef = useRef(files);
  filesRef.current = files;

  // Al abrir, la primera pestaña; al cerrar, se sueltan los archivos
  useEffect(() => {
    if (open) setCurrent(orders[0]?.id ?? null);
    else {
      Object.values(filesRef.current).forEach((f) => URL.revokeObjectURL(f.url));
      setFiles({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const fetchPdf = async (id: string) => {
    const have = filesRef.current[id];
    if (have) return have;
    const { name, blob } = await api.getPurchaseOrderPdf(id);
    const f = { name, blob, url: URL.createObjectURL(blob) };
    setFiles((prev) => ({ ...prev, [id]: f }));
    return f;
  };

  useEffect(() => {
    if (!open || !current || filesRef.current[current]) return;
    setLoading(current);
    fetchPdf(current)
      .catch((e) => showToast("error", api.errorMessage(e, "No se pudo generar el PDF")))
      .finally(() => setLoading((l) => (l === current ? null : l)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, current]);

  const order = orders.find((o) => o.id === current);
  const file = current ? files[current] : undefined;

  const downloadAll = async () => {
    setAll(true);
    try {
      for (const o of orders) {
        const f = await fetchPdf(o.id);
        api.downloadBlob(f.blob, f.name);
        await new Promise((r) => setTimeout(r, 500)); // el navegador puede pedir permiso para varias descargas
      }
      showToast("success", `${orders.length} PDF descargados (uno por proveedor)`);
    } catch (e) {
      showToast("error", api.errorMessage(e, "No se pudieron descargar todos"));
    } finally {
      setAll(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-4xl max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>PDF para {orders.length === 1 ? orders[0].supplierName : "proveedores"}</DialogTitle>
          <DialogDescription>Un PDF por proveedor, con foto, modelo, color, talla y pares. Sin costos ni marcas de encargo.</DialogDescription>
        </DialogHeader>

        {orders.length > 1 && (
          <div className="flex flex-wrap gap-1 border-b border-gray-200" role="tablist">
            {orders.map((o) => (
              <button key={o.id} type="button" role="tab" aria-selected={o.id === current} onClick={() => setCurrent(o.id)}
                className={`px-3 py-1.5 text-sm border-b-2 -mb-px ${o.id === current ? "border-gray-900 font-medium text-gray-900" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
                {o.supplierName} <span className="text-xs text-gray-400">{o.folio}</span>
              </button>
            ))}
          </div>
        )}

        {order && (order.pendingPieces ?? 0) > 0 && (
          <p className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {order.supplierName} tiene {order.pendingPieces} {order.pendingPieces === 1 ? "par" : "pares"} de encargos sin agregar; no van en este PDF. Agrégalos en la Caja si quieres que vayan.
          </p>
        )}

        <div className="relative h-[62vh] min-h-[380px] border border-gray-200 rounded bg-gray-50 flex items-center justify-center">
          {loading === current || !file
            ? <span className="text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin inline mr-2" />Generando PDF…</span>
            : <iframe title={`Vista previa ${order?.folio ?? ""}`} src={file.url} className="absolute inset-0 w-full h-full rounded" />}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cerrar</Button>
          {orders.length > 1 && (
            <Button variant="outline" onClick={() => void downloadAll()} disabled={all}>
              {all ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}Descargar todos ({orders.length})
            </Button>
          )}
          <Button onClick={() => file && api.downloadBlob(file.blob, file.name)} disabled={!file}>
            <Download className="w-4 h-4" />Descargar{orders.length > 1 && order ? ` ${order.supplierName}` : ""}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
