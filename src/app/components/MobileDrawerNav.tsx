import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { X, LogOut, ChevronDown } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { useAudit } from '../store/AuditContext';
import logo from '../../assets/logo_las_plabes.jpg';
import {
  NAV_SECTIONS,
  SETTINGS_SECTION,
  isPathActive,
  isSectionActive,
  sectionForPath,
  visibleItems,
  sectionHref,
  type NavItem,
  type NavSection,
} from '../config/navigation';

interface MobileDrawerNavProps {
  isOpen: boolean;
  onClose: () => void;
}

function SubRow({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  if (item.disabled) {
    return (
      <div className="flex items-center gap-2 pl-3 pr-2 min-h-[44px] text-sm text-gray-400">
        {item.label}
        <span className="ml-auto text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">Pronto</span>
      </div>
    );
  }
  return (
    <Link
      to={item.path}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2 pl-3 pr-2 min-h-[44px] text-sm border-l-2 -ml-px ${
        active ? 'border-emerald-600 text-emerald-700 font-medium' : 'border-transparent text-gray-600'
      }`}
    >
      {item.label}
      {item.tag && (
        <span className="ml-auto text-[10px] font-medium bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">
          {item.tag}
        </span>
      )}
    </Link>
  );
}

export function MobileDrawerNav({ isOpen, onClose }: MobileDrawerNavProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { hasPermission, hasAnyPermission, logout, currentUser } = useAuth();
  const { auditLog } = useAudit();
  const itemsOf = (s: NavSection) => visibleItems(s, hasPermission, hasAnyPermission);

  // Se despliega solo la sección de la pantalla actual; tocar otra la abre
  const [openId, setOpenId] = useState<string | null>(sectionForPath(pathname));
  useEffect(() => {
    if (isOpen) setOpenId(sectionForPath(pathname));
  }, [isOpen, pathname]);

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

  const renderSection = (section: NavSection) => {
    const items = itemsOf(section);
    if (items.length === 0) return null;
    const Icon = section.icon;
    const active = isSectionActive(section, pathname);
    const rowClass = `w-full flex items-center gap-3 px-3 min-h-[48px] rounded-lg text-[15px] ${
      active ? 'bg-emerald-50 text-emerald-700 font-semibold' : 'text-gray-800 font-medium active:bg-gray-100'
    }`;

    // Una sola pantalla: link directo
    if (items.length === 1) {
      return (
        <Link key={section.id} to={sectionHref(items)} onClick={onClose} className={rowClass}>
          <Icon className="w-5 h-5" />
          {section.label}
          {items[0].tag && (
            <span className="ml-auto text-[10px] font-medium bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">
              {items[0].tag}
            </span>
          )}
        </Link>
      );
    }

    const expanded = openId === section.id;
    return (
      <div key={section.id}>
        <button
          type="button"
          onClick={() => setOpenId(expanded ? null : section.id)}
          aria-expanded={expanded}
          className={rowClass}
        >
          <Icon className="w-5 h-5" />
          {section.label}
          <ChevronDown className={`ml-auto w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
        {expanded && (
          <div className="ml-[22px] mb-1 border-l border-gray-200">
            {items.map((item) => (
              <SubRow key={item.path} item={item} active={isPathActive(pathname, item.path)} onClick={onClose} />
            ))}
          </div>
        )}
      </div>
    );
  };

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

        <nav aria-label="Menú principal" className="flex-1 px-3 py-3 overflow-y-auto space-y-0.5">
          {NAV_SECTIONS.map(renderSection)}
          {itemsOf(SETTINGS_SECTION).length > 0 && (
            <div className="mt-3 pt-3 border-t border-gray-200">{renderSection(SETTINGS_SECTION)}</div>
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
