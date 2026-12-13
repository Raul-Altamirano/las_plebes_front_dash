import { useCallback, useRef } from "react";

/**
 * Carga por sección: devuelve `ensureLoaded()`, que pide los datos al backend
 * SOLO la primera vez que se llama. Las siguientes veces no hace nada
 * (los datos se quedan en memoria); para volver a pedirlos se usa `refresh()`
 * (el botón "Actualizar" de cada sección).
 *
 * `failed`: si la última carga falló (p. ej. AWS respondió 429), la siguiente
 * pantalla que llame `ensureLoaded()` lo vuelve a pedir en ese momento.
 */
export function useLoadOnce(refresh: () => Promise<unknown> | void, failed = false) {
  const requested = useRef(false);
  const failedRef = useRef(failed);
  failedRef.current = failed;
  return useCallback(() => {
    if (requested.current && !failedRef.current) return;
    requested.current = true;
    void refresh();
  }, [refresh]);
}
