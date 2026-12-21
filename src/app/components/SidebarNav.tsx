import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import logo from '../../assets/logo_las_plabes.jpg';
import {
  NAV_SECTIONS,
  SETTINGS_SECTION,
  isPathActive,
  isSectionActive,
  visibleItems,
  sectionHref,
  type NavItem,
  type NavSection,
} from '../config/navigation';

function Tag({ text }: { text: string }) {
  return (
    <span className="ml-auto text-[10px] font-medium bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">
      {text}
    </span>
  );
}

function SubRow({ item, active }: { item: NavItem; active: boolean }) {
  if (item.disabled) {
    return (
      <div className="flex items-center gap-2 pl-3 pr-2 py-1.5 text-sm text-gray-400 cursor-not-allowed">
        {item.label}
        <span className="ml-auto text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">Pronto</span>
      </div>
    );
  }
  return (
    <Link
      to={item.path}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-md text-sm border-l-2 -ml-px transition-colors ${
        active
          ? 'border-emerald-600 text-emerald-700 font-medium'
          : 'border-transparent text-gray-600 hover:text-gray-900'
      }`}
    >
      {item.label}
      {item.tag && <Tag text={item.tag} />}
    </Link>
  );
}

function SectionRow({ section, items, pathname }: { section: NavSection; items: NavItem[]; pathname: string }) {
  const Icon = section.icon;
  const active = isSectionActive(section, pathname);
  const single = items.length === 1;
  const tag = single ? items[0].tag : undefined;

  return (
    <div>
      <Link
        to={sectionHref(items)}
        aria-current={active && single ? 'page' : undefined}
        className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
          active ? 'bg-emerald-50 text-emerald-700 font-medium' : 'text-gray-700 hover:bg-gray-100'
        }`}
      >
        <Icon className="w-[18px] h-[18px]" />
        <span className="text-sm">{section.label}</span>
        {tag && <Tag text={tag} />}
      </Link>

      {/* Los subtemas solo se ven en la sección donde estás */}
      {active && !single && (
        <div className="ml-[22px] mt-0.5 mb-1.5 border-l border-gray-200 space-y-0.5">
          {items.map((item) => (
            <SubRow key={item.path} item={item} active={isPathActive(pathname, item.path)} />
          ))}
        </div>
      )}
    </div>
  );
}

export function SidebarNav() {
  const { pathname } = useLocation();
  const { hasPermission, hasAnyPermission } = useAuth();
  const itemsOf = (s: NavSection) => visibleItems(s, hasPermission, hasAnyPermission);
  const settingsItems = itemsOf(SETTINGS_SECTION);

  return (
    <aside className="hidden lg:flex lg:flex-col w-60 bg-white border-r border-gray-200 h-screen sticky top-0">
      <div className="px-4 py-4 border-b border-gray-200 flex items-center gap-3">
        <img src={logo} alt="Las Plebes" className="w-10 h-10 object-contain rounded-md" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900 leading-tight">Las Plebes</p>
          <p className="text-xs text-gray-500">Dashboard</p>
        </div>
      </div>

      <nav aria-label="Menú principal" className="flex-1 px-3 py-3 overflow-y-auto space-y-0.5">
        {NAV_SECTIONS.map((section) => {
          const items = itemsOf(section);
          if (items.length === 0) return null;
          return <SectionRow key={section.id} section={section} items={items} pathname={pathname} />;
        })}

        {settingsItems.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-200">
            <SectionRow section={SETTINGS_SECTION} items={settingsItems} pathname={pathname} />
          </div>
        )}
      </nav>
    </aside>
  );
}
