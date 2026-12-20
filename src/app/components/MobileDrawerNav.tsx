import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { X, LogOut, ChevronDown } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { useAudit } from '../store/AuditContext';
import logo from '../../assets/logo_las_plabes.jpg';
import {
  HOME_ITEM,
  NAV_GROUPS,
  ADMIN_ITEMS,
  isPathActive,
  groupForPath,
  canSee,
  type NavItem,
} from '../config/navigation';

interface MobileDrawerNavProps {
  isOpen: boolean;
  onClose: () => void;
}

function MobileRow({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  if (item.disabled) {
    return (
      <div className="flex items-center gap-3 px-3 py-2.5 text-gray-400 rounded-lg">
        <Icon className="w-5 h-5" />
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
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
        active ? 'bg-emerald-50 text-emerald-700 font-medium' : 'text-gray-700 active:bg-gray-100'
      }`}
    >
      <Icon className="w-5 h-5" />
      <span className="text-sm">{item.label}</span>
      {item.tag && (
        <span className="ml-auto text-[10px] font-medium bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">
          {item.tag}
        </span>
      )}
    </Link>
  );
}

export function MobileDrawerNav({ isOpen, onClose }: MobileDrawerNavProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission, hasAnyPermission, logout, currentUser } = useAuth();
  const { auditLog } = useAudit();
  const visible = (i: NavItem) => canSee(i, hasPermission, hasAnyPermission);

  // En móvil los grupos se pliegan; se abre solo el de la pantalla actual
  const [openGroup, setOpenGroup] = useState<string | null>(groupForPath(location.pathname));
  useEffect(() => {
    if (isOpen) setOpenGroup(groupForPath(location.pathname));
  }, [isOpen, location.pathname]);

  const handleLogout = () => {
    if (currentUser) {
      auditLog({
        action: 'AUTH_LOGOUT',
        entity: { type: 'user', id: currentUser.id, label: currentUser.name },
        metadata: { timestamp: new Date().toISOString() },
      });
    }
    logout();
    navigate('/login');
  };

  const adminItems = ADMIN_ITEMS.filter(visible);

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={onClose} />}

      <aside
        className={`fixed top-0 left-0 h-[100dvh] w-[85vw] max-w-xs bg-white border-r border-gray-200 z-50 transform transition-transform duration-300 lg:hidden flex flex-col ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-hidden={!isOpen}
      >
        <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-3">
          <img src={logo} alt="Las Plebes" className="w-9 h-9 object-contain rounded-md" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 leading-tight">Las Plebes</p>
            <p className="text-xs text-gray-500">Dashboard</p>
          </div>
          <button onClick={onClose} className="text-gray-500 p-2 -mr-2" aria-label="Cerrar menú">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-3 overflow-y-auto">
          <MobileRow item={HOME_ITEM} active={isPathActive(location.pathname, HOME_ITEM.path)} onClick={onClose} />

          {NAV_GROUPS.map((group) => {
            const items = group.items.filter(visible);
            if (items.length === 0) return null;
            const GroupIcon = group.icon;
            const expanded = openGroup === group.id;
            const hasActive = items.some((i) => isPathActive(location.pathname, i.path));
            return (
              <div key={group.id} className="mt-1">
                <button
                  type="button"
                  onClick={() => setOpenGroup(expanded ? null : group.id)}
                  aria-expanded={expanded}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold ${
                    hasActive ? 'text-emerald-700' : 'text-gray-900'
                  }`}
                >
                  <GroupIcon className="w-5 h-5" />
                  {group.label}
                  <ChevronDown className={`ml-auto w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                </button>
                {expanded && (
                  <div className="ml-4 pl-2 border-l border-gray-200 space-y-0.5 pb-1">
                    {items.map((item) => (
                      <MobileRow
                        key={item.path}
                        item={item}
                        active={isPathActive(location.pathname, item.path)}
                        onClick={onClose}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {adminItems.length > 0 && (
            <div className="mt-3 pt-3 border-t border-gray-200 space-y-0.5">
              {adminItems.map((item) => (
                <MobileRow key={item.path} item={item} active={isPathActive(location.pathname, item.path)} onClick={onClose} />
              ))}
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-gray-200">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg transition-colors text-red-600 active:bg-red-50"
          >
            <LogOut className="w-5 h-5" />
            <span className="text-sm font-medium">Cerrar sesión</span>
          </button>
        </div>
      </aside>
    </>
  );
}
