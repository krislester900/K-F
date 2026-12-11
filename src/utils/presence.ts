import type { PresenceInfo } from "../types/models";

function startOfDay(d: Date): number {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy.getTime();
}

/**
 * Human-readable presence label in French:
 * "En ligne", "Vu à 14:32", "Vu hier à 18:04", "Vu mardi à 09:15", "Vu le 04/12 à 12:03".
 * Returns null when presence is unknown (no doc yet).
 */
export function formatPresenceLabel(presence?: PresenceInfo | null): string | null {
  if (!presence) return null;
  if (presence.online) return "En ligne";
  if (!presence.lastSeenAtMs) return "Hors ligne";

  const seen = new Date(presence.lastSeenAtMs);
  const now = new Date();
  const time = seen.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  const diffDays = Math.round((startOfDay(now) - startOfDay(seen)) / 86_400_000);
  if (diffDays <= 0) return `Vu à ${time}`;
  if (diffDays === 1) return `Vu hier à ${time}`;
  if (diffDays < 7) {
    const weekday = seen.toLocaleDateString("fr-FR", { weekday: "long" });
    return `Vu ${weekday} à ${time}`;
  }
  return `Vu le ${seen.toLocaleDateString("fr-FR")} à ${time}`;
}
