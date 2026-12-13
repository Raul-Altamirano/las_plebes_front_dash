import { useCallback, useRef } from "react";

/**
 * Carga por sección: devuelve `ensureLoaded()`, que pide los datos al backend
 * SOLO la primera vez que se llama. Las siguientes veces no hace nada
 * (los datos se quedan en memoria); para volver a pedirlos se usa `refresh()`
 * (el botón "Actualizar" de cada sección).
 */
export function useLoadOnce(refresh: () => Promise<unknown> | void) {
  const requested = useRef(false);
  return useCallback(() => {
    if (requested.current) return;
    requested.current = true;
    void refresh();
  }, [refresh]);
}
