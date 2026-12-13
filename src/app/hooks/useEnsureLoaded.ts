import { useEffect } from "react";

/**
 * La pantalla declara qué datos necesita: `useEnsureLoaded(products.ensureLoaded, categories.ensureLoaded)`.
 * Cada sección se pide solo si no se había pedido antes en esta sesión.
 */
export function useEnsureLoaded(...loaders: Array<(() => void) | undefined>) {
  useEffect(() => {
    loaders.forEach((load) => load?.());
    // Solo al montar la pantalla: ensureLoaded ya evita pedir dos veces.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
