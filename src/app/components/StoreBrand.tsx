import logo from "../../assets/logo_las_plabes.jpg";
import { getStore } from "../../api/store";

/** Logo y nombre de la tienda de la sesión. Las que aún no tienen logo muestran su inicial. */
export function StoreBrand({ size = "w-10 h-10" }: { size?: string }) {
  const { tenantId, name } = getStore();
  return (
    <>
      {tenantId === "lasplebes" ? (
        <img src={logo} alt="" className={`${size} object-contain rounded-md`} />
      ) : (
        <span aria-hidden className={`${size} shrink-0 rounded-md bg-gray-900 text-white font-semibold flex items-center justify-center`}>
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900 leading-tight truncate" title={name}>{name}</p>
        <p className="text-xs text-gray-500">Dashboard</p>
      </div>
    </>
  );
}
