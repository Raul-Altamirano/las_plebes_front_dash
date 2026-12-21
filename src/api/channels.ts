// src/api/channels.ts
// Asistente de conexión (Canales → Conexión). Lambda FUNL-SAAS-META-CATALOGS.
import { createApiClient } from './http';

const metaRoot = createApiClient(
  (import.meta.env.VITE_META_API_ROOT as string | undefined) ?? '/api/meta-root'
);

/** ok = listo · warning = funciona pero conviene actuar · action = falta algo de la tienda
 *  blocked = depende de Xokly · pending = falta un paso anterior */
export type StepStatus = 'ok' | 'warning' | 'action' | 'blocked' | 'pending';

export type MetaStepKey = 'facebook' | 'pagina' | 'instagram' | 'catalogo' | 'whatsapp';

export interface PageOption { accountId: string; pageId: string; pageName: string; isActive: boolean }
export interface CatalogOption { id: string; name: string }

export interface MetaHealth {
  checkedAt: string;
  done: number;
  total: number;
  order: MetaStepKey[];
  steps: {
    facebook: {
      status: StepStatus;
      reason?: 'not_connected' | 'token_invalid' | 'data_access_expired' | 'data_access_expiring';
      accountId?: string;
      accountName?: string | null;
      dataAccessExpiresAt?: string | null;
      dataAccessDaysLeft?: number | null;
    };
    pagina: {
      status: StepStatus;
      reason?: 'no_active_page' | 'no_pages' | 'page_unreachable';
      pageId?: string;
      pageName?: string;
      pagesAvailable?: PageOption[];
    };
    instagram: {
      status: StepStatus;
      reason?: 'permission_not_enabled' | 'needs_reconnect' | 'not_linked';
      username?: string | null;
      instagramId?: string;
      savedUsername?: string | null;
    };
    catalogo: {
      status: StepStatus;
      reason?: 'no_catalog_selected' | 'no_catalogs' | 'catalog_unreachable' | 'name_mismatch';
      catalogId?: string;
      catalogName?: string;
      productCount?: number | null;
      catalogsAvailable?: CatalogOption[];
    };
    whatsapp: {
      status: StepStatus;
      reason?: 'not_configured' | 'number_unreachable' | 'order_template_missing' | 'low_quality';
      mode?: 'xokly' | 'propio';
      number?: string | null;
      verifiedName?: string | null;
      quality?: string | null;
      orderNotices?: boolean;
    };
  };
}

export async function getMetaHealth(): Promise<MetaHealth> {
  const res = await metaRoot<any>('/api/v1/channels/meta/health', { label: '[CHANNELS] metaHealth' });
  return (res.data ?? res) as MetaHealth;
}

export async function refreshInstagram(accountId: string, pageId: string): Promise<{ linked: boolean; username: string | null }> {
  const res = await metaRoot<any>(
    `/auth/facebook/accounts/${accountId}/pages/${pageId}/refresh-instagram`,
    { method: 'POST', label: '[CHANNELS] refreshInstagram' }
  );
  return res.data ?? res;
}
