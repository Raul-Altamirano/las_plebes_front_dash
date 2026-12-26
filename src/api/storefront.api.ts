// src/api/storefront.api.ts — home de la tienda (lambda de productos)
import { createApiClient } from "./http";
import { uploadToSignedUrl, generateUniqueFileName } from "../app/services/uploadProvider";
import type { Banner, BannerContent, BannerSpace, Block, StorefrontHome } from "../app/types/storefront";
import type { StoreSettings, StoreSettingsView } from "../app/types/storeSettings";

const apiFetch = createApiClient(
  (import.meta.env.VITE_CATALOG_BASE_URL as string | undefined) ?? "/api/catalog-products"
);

type Data<T> = { data: T };

export const getHome = async () =>
  (await apiFetch<Data<StorefrontHome>>("/storefront/home", { label: "storefront.get" })).data;

export const saveDraft = async (blocks: Block[], revision: number) =>
  (await apiFetch<Data<StorefrontHome>>("/storefront/home/draft", { method: "PUT", label: "storefront.draft", body: JSON.stringify({ blocks, revision }) })).data;

export const publishHome = async (revision: number) =>
  (await apiFetch<Data<StorefrontHome>>("/storefront/home/publish", { method: "POST", label: "storefront.publish", body: JSON.stringify({ revision }) })).data;

export const discardDraft = async (revision: number) =>
  (await apiFetch<Data<StorefrontHome>>("/storefront/home/discard", { method: "POST", label: "storefront.discard", body: JSON.stringify({ revision }) })).data;

// Todas regresan la lista completa: activar uno puede apagar a otro.
export interface BannersView { items: Banner[]; spaces: BannerSpace[] }

export const listBanners = () =>
  apiFetch<BannersView>("/storefront/banners", { label: "storefront.banners" });

export const createBanner = (body: BannerContent) =>
  apiFetch<BannersView & { id: string }>("/storefront/banners", { method: "POST", label: "storefront.banners.create", body: JSON.stringify(body) });

export const updateBanner = (id: string, body: BannerContent & { rev: number }) =>
  apiFetch<BannersView>(`/storefront/banners/${id}`, { method: "PUT", label: "storefront.banners.update", body: JSON.stringify(body) });

/** `home` viene solo si hubo que agregarle el primer espacio de banner */
export const setBannerActive = (id: string, active: boolean, spaceId?: string) =>
  apiFetch<BannersView & { home: StorefrontHome | null }>(`/storefront/banners/${id}/active`, { method: "PATCH", label: "storefront.banners.active", body: JSON.stringify({ active, spaceId }) });

export const deleteBanner = (id: string) =>
  apiFetch<BannersView>(`/storefront/banners/${id}`, { method: "DELETE", label: "storefront.banners.delete" });

// ─── Mi tienda ────────────────────────────────────────────────────────────────
export const getSettings = async () =>
  (await apiFetch<Data<StoreSettingsView>>("/storefront/settings", { label: "storefront.settings" })).data;

export const saveSettings = async (settings: StoreSettings, revision: number) =>
  (await apiFetch<Data<StoreSettingsView>>("/storefront/settings", { method: "PUT", label: "storefront.settings.save", body: JSON.stringify({ settings, revision }) })).data;

// ─── Fotos ────────────────────────────────────────────────────────────────────
const MAX_SIDE = 2400;
const MAX_INPUT_MB = 20;

/** Baja la foto a un tamaño que carga rápido en la tienda (WebP, o JPG si el navegador no puede). */
async function shrink(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error(`No se pudo abrir "${file.name}". Usa JPG, PNG o WebP.`); });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const toBlob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.86));
    let blob = await toBlob("image/webp");
    if (blob?.type !== "image/webp") blob = await toBlob("image/jpeg");
    if (!blob) throw new Error(`No se pudo preparar "${file.name}".`);
    // Si ya venía ligera y del tamaño correcto, se queda la original
    if (scale === 1 && file.size <= blob.size) return file;
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${ext}`, { type: blob.type });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Sube fotos desde el dispositivo y regresa sus direcciones, en el mismo orden. */
export async function uploadPhotos(files: File[]): Promise<string[]> {
  for (const f of files) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) throw new Error(`"${f.name}" no es JPG, PNG ni WebP.`);
    if (f.size > MAX_INPUT_MB * 1024 * 1024) throw new Error(`"${f.name}" pesa más de ${MAX_INPUT_MB} MB.`);
  }
  const ready: File[] = [];
  for (const f of files) ready.push(await shrink(f)); // una por una: en celular, varias a la vez agotan la memoria
  const { data } = await apiFetch<Data<{ uploadUrl: string; publicUrl: string }[]>>("/uploads/signed-urls", {
    method: "POST", label: "storefront.upload",
    body: JSON.stringify({ scope: "storefront", files: ready.map((f) => ({ fileName: generateUniqueFileName(f.name), fileType: f.type })) }),
  });
  await Promise.all(ready.map(async (f, i) => {
    const r = await uploadToSignedUrl(f, data[i].uploadUrl);
    if (!r.success) throw new Error(`No se pudo subir "${f.name}". Intenta de nuevo.`);
  }));
  return data.map((d) => d.publicUrl);
}
