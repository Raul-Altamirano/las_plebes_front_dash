/** A dónde ir después de entrar (?from=…). Solo rutas internas del dash; si no, el inicio. */
export function returnTo(search: string): string {
  const from = new URLSearchParams(search).get("from") ?? "";
  return /^\/(?![/\\]|login)/.test(from) ? from : "/dashboard";
}
