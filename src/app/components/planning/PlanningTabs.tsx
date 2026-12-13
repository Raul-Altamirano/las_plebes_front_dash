// Pestañas de Planeación: Encargos (principal) y Resurtido.
import { NavLink } from "react-router";

export function PlanningTabs() {
  const cls = ({ isActive }: { isActive: boolean }) =>
    `pb-2 border-b-2 ${isActive ? "border-gray-900 font-medium text-gray-900" : "border-transparent text-gray-500 hover:text-gray-800"}`;
  return (
    <div className="flex gap-5 border-b border-gray-200 text-sm">
      <NavLink to="/planning" end className={cls}>Encargos</NavLink>
      <NavLink to="/planning/restock" className={cls}>Resurtido</NavLink>
    </div>
  );
}
