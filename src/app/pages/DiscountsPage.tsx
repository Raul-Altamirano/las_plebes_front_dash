// src/app/pages/DiscountsPage.tsx — Marketing › Descuentos
// Promociones (automáticas) y cupones (con código) en una sola entrada del menú.
// Reusa las pantallas de siempre; /promotions y /coupons siguen funcionando como antes.
import { useSearchParams } from 'react-router';
import { useAuth } from '../store/AuthContext';
import Promotions from './Promotions';
import Coupons from './Coupons';

type Tab = 'promociones' | 'cupones';

const TABS: { id: Tab; label: string; hint: string; permission: string }[] = [
  { id: 'promociones', label: 'Promociones', hint: 'Se aplican solas', permission: 'promo:read' },
  { id: 'cupones', label: 'Cupones', hint: 'Con código', permission: 'coupon:read' },
];

export default function DiscountsPage() {
  const { hasPermission } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs = TABS.filter((t) => hasPermission(t.permission));
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = tabs.some((t) => t.id === asked) ? (asked as Tab) : (tabs[0]?.id ?? 'promociones');

  return (
    <div className="space-y-5">
      {tabs.length > 1 && (
        <div role="tablist" aria-label="Tipo de descuento" className="flex gap-6 border-b border-gray-200 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setParams(t.id === tabs[0].id ? {} : { tab: t.id }, { replace: true })}
              className={`-mb-px min-h-[44px] border-b-2 text-sm whitespace-nowrap ${
                tab === t.id ? 'border-emerald-600 text-gray-900 font-semibold' : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              {t.label} <span className="font-normal text-gray-400">· {t.hint}</span>
            </button>
          ))}
        </div>
      )}
      {tab === 'promociones' ? <Promotions /> : <Coupons />}
    </div>
  );
}
