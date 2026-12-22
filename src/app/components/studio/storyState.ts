// Cómo está una historia en cada red. Sale de las fechas guardadas: no hay que pedir nada para que avance.
import type { PublishedNetwork, PublishedStory } from "../../../api/studio.api";

export type NetState = "live" | "expired" | "removed" | "failed" | "unknown" | "pending";

export function stateOf(n: PublishedNetwork, now: number): NetState {
  if (n.status === "failed" || n.status === "unknown") return n.status;
  if (n.status !== "published") return "pending";
  if (n.expiresAt && Date.parse(n.expiresAt) <= now) return "expired";
  return n.removedAt ? "removed" : "live";
}

export const isLive = (s: PublishedStory, now: number) => Object.values(s.networks).some((n) => n && stateOf(n, now) === "live");
