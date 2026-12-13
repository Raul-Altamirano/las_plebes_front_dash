/**
 * Reintento automático cuando AWS frena las lambdas (429 "Rate Exceeded" o 503).
 * Solo para lecturas (GET/HEAD) a las APIs: nunca repite un POST/PUT/PATCH/DELETE,
 * para no crear o cambiar algo dos veces.
 * Espera 1 s, 2 s y 4 s (con un poco de azar) antes de cada reintento.
 */
const RETRY_STATUS = new Set([429, 503]);
const DELAYS_MS = [1000, 2000, 4000];

function isApiUrl(url: string): boolean {
  return (
    url.includes("/api/") ||
    url.includes(".execute-api.") ||
    url.includes(".lambda-url.")
  );
}

export function installFetchRetry() {
  if (typeof window === "undefined" || (window as any).__fetchRetryInstalled) return;
  (window as any).__fetchRetryInstalled = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const canRetry = (method === "GET" || method === "HEAD") && isApiUrl(url);

    let res = await originalFetch(input, init);
    if (!canRetry) return res;

    for (const delay of DELAYS_MS) {
      if (!RETRY_STATUS.has(res.status)) return res;
      await new Promise((r) => setTimeout(r, delay + Math.random() * 300));
      res = await originalFetch(input, init);
    }
    return res;
  };
}
