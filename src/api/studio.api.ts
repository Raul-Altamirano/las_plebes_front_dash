// src/api/studio.api.ts
// Estudio (Marketing › Estudio): sube la imagen a R2 y publica la historia.
// Publica la lambda FUNL-SAAS-META-CATALOGS; la foto se sube con la de productos (carpeta storefront).
import { createApiClient } from "./http";
import { generateUniqueFileName, uploadToSignedUrl } from "../app/services/uploadProvider";

const metaRoot = createApiClient((import.meta.env.VITE_META_API_ROOT as string | undefined) ?? "/api/meta-root");
const catalog = createApiClient((import.meta.env.VITE_CATALOG_BASE_URL as string | undefined) ?? "/api/catalog-products");

export type StoryNetwork = "ig" | "fb";
/** failed = no salió, se puede reintentar · unknown = Meta no respondió: revisar la app antes de reintentar */
export type PublishStatus = "preparing" | "processing" | "publishing" | "published" | "failed" | "unknown";

export interface StoryPost {
  id: string;
  pageId: string;
  pageName: string | null;
  imageUrl: string;
  done: boolean;
  networks: Partial<Record<StoryNetwork, { status: PublishStatus; error: string | null; username: string | null }>>;
}

/** Una red de una historia de la lista, ya con sus reintentos juntos */
export interface PublishedNetwork {
  status: PublishStatus;
  error: string | null;
  username: string | null;
  /** El intento al que corresponde (para preguntar cómo va) */
  postId: string;
  publishedAt: string | null;
  expiresAt: string | null;
  /** La borraron desde la app de Instagram o Facebook */
  removedAt: string | null;
  url: string | null;
}

export interface PublishedStory {
  id: string;
  template: string | null;
  product: { id: string | null; name: string | null } | null;
  price: number | null;
  imageUrl: string;
  pageId: string;
  pageName: string | null;
  createdAt: string;
  networks: Partial<Record<StoryNetwork, PublishedNetwork>>;
}

export type PublishedRange = "live" | "7d" | "all";
export interface PublishedList { items: PublishedStory[]; liveCount: number; nextBefore: string | null }

export interface PublishStoryBody {
  /** Identifica esta publicación: repetir la petición con el mismo no publica dos veces */
  requestId: string;
  networks: StoryNetwork[];
  imageUrl: string;
  /** La página que la persona confirmó en pantalla */
  pageId: string;
  template: string;
  product: { id: string; name: string } | null;
  price: number | null;
  /** Reintento de una red: id de la publicación original, para verlas como una sola */
  retryOf?: string;
}

/** Sube el JPG tal cual (Instagram solo acepta JPG, por eso no usa uploadPhotos, que pasa a WebP). */
export async function uploadStoryImage(jpg: Blob): Promise<string> {
  const file = new File([jpg], generateUniqueFileName("historia.jpg"), { type: "image/jpeg" });
  const { data } = await catalog<{ data: { uploadUrl: string; publicUrl: string }[] }>("/uploads/signed-urls", {
    method: "POST", label: "studio.upload",
    body: JSON.stringify({ scope: "storefront", files: [{ fileName: file.name, fileType: file.type }] }),
  });
  const r = await uploadToSignedUrl(file, data[0].uploadUrl);
  if (!r.success) throw new Error("No se pudo subir la imagen. Intenta de nuevo.");
  return data[0].publicUrl;
}

export async function publishStory(body: PublishStoryBody): Promise<StoryPost> {
  const res = await metaRoot<{ data: StoryPost }>("/api/v1/channels/meta/publish", { method: "POST", label: "studio.publish", body: JSON.stringify(body) });
  return res.data;
}

/** Cómo va. Al consultarlo, la lambda también termina de publicar en Instagram. */
export async function getStoryPost(id: string): Promise<StoryPost> {
  const res = await metaRoot<{ data: StoryPost }>(`/api/v1/channels/meta/publish/${encodeURIComponent(id)}`, { label: "studio.publishStatus" });
  return res.data;
}

/** Historias publicadas. No publica nada; de paso revisa con Meta cuáles siguen vivas. */
export async function listStories(range: PublishedRange, before?: string | null): Promise<PublishedList> {
  const q = new URLSearchParams({ range, ...(before ? { before } : {}) });
  const res = await metaRoot<{ data: PublishedList }>(`/api/v1/channels/meta/publish?${q}`, { label: "studio.list" });
  return res.data;
}
