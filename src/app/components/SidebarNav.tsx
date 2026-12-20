import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import logo from '../../assets/logo_las_plabes.jpg';
import {
  HOME_ITEM,
  NAV_GROUPS,
  ADMIN_ITEMS,
  isPathActive,
  canSee,
  type NavItem,
} from '../config/navigation';

function NavRow({ item, active, onClick }: { item: NavItem; active: boolean; onClick?: () => void }) {
  const Icon = item.icon;

  if (item.disabled) {
    return (
      <div className="flex items-center gap-3 px-3 py-1.5 text-gray-400 rounded-lg cursor-not-allowed">
        <Icon className="w-4 h-4" />
        <span className="text-sm">{item.label}</span>
        <span className="ml-auto text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">Pronto</span>
      </div>
    );
  }

  return (
    <Link
      to={item.path}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-3 px-3 py-1.5 rounded-lg transition-colors ${
        active ? 'bg-emerald-50 text-emerald-700 font-medium' : 'text-gray-700 hover:bg-gray-100'
      }`}
    >
      <Icon className="w-4 h-4" />
      <span className="text-sm">{item.label}</span>
      {item.tag && (
        <span className="ml-auto text-[10px] font-medium bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">
          {item.tag}
        </span>
      )}
    </Link>
  );
}

export { NavRow };

export function SidebarNav() {
  const location = useLocation();
  const { hasPermission, hasAnyPermission } = useAuth();
  const visible = (i: NavItem) => canSee(i, hasPermission, hasAnyPermission);
  const adminItems = ADMIN_ITEMS.filter(visible);

  return (
    <aside className="hidden lg:flex lg:flex-col w-60 bg-white border-r border-gray-200 h-screen sticky top-0">
      {/* Logo compacto: libera espacio para el menú */}
      <div className="px-4 py-4 border-b border-gray-200 flex items-center gap-3">
        <img src={logo} alt="Las Plebes" className="w-10 h-10 object-contain rounded-md" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900 leading-tight">Las Plebes</p>
          <p className="text-xs text-gray-500">Dashboard</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-3 overflow-y-auto">
        <NavRow item={HOME_ITEM} active={isPathActive(location.pathname, HOME_ITEM.path)} />

        {NAV_GROUPS.map((group) => {
          const items = group.items.filter(visible);
          if (items.length === 0) return null;
          return (
            <div key={group.id} className="mt-3">
              <p className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => (
                  <NavRow key={item.path} item={item} active={isPathActive(location.pathname, item.path)} />
                ))}
              </div>
            </div>
          );
        })}

        {/* Administración dentro del scroll: así las 5 secciones caben en pantallas de ~900 px */}
        {adminItems.length > 0 && (
          <div className="mt-4 pt-3 border-t border-gray-200 space-y-0.5">
            {adminItems.map((item) => (
              <NavRow key={item.path} item={item} active={isPathActive(location.pathname, item.path)} />
            ))}
          </div>
        )}
      </nav>
    </aside>
  );
}
