// The menu's "Special Games" group: the current season's events, each a link
// to its page (a meet's results, a tournament's bracket). Read once per
// visit, the first time the group is open, so a visit that never opens it
// asks for nothing. A meet uploaded during the visit shows after a reload.
// An event is marked new for a week after it was added to the site.
import { useEffect, useState } from "react";
import { useSeason } from "@/context/SeasonContext";
import { fetchBrackets } from "@/lib/api/brackets";
import { fetchMeets } from "@/lib/api/meets";
import { meetPagePath } from "@/lib/meets";

export interface SpecialGameLink {
  href: string;
  text: string;
  kind: "meet" | "tournament";
  /** Added to the site in the last NEW_FOR_DAYS days. */
  isNew: boolean;
}

/** How long an event carries the menu's "NEW" mark, from when it was added (not from the day it was played). */
export const NEW_FOR_DAYS = 7;
const addedLately = (createdAt: string, now: number) => now - Date.parse(createdAt) < NEW_FOR_DAYS * 24 * 60 * 60 * 1000;

/** The tournaments page opened on one tournament. */
export const tournamentPagePath = (tournamentId: string) => `/tournaments?tournament=${encodeURIComponent(tournamentId)}`;

/** The current season's special games, meets first; null until `wanted` and loaded. Empty when they can't be read. */
export function useSpecialGameLinks(wanted: boolean): SpecialGameLink[] | null {
  const seasonId = useSeason().currentSeason?.id;
  const [loaded, setLoaded] = useState<{ seasonId: string; links: SpecialGameLink[] } | null>(null);
  const have = loaded?.seasonId === seasonId;

  useEffect(() => {
    if (!wanted || !seasonId || have) return;
    let live = true;
    Promise.all([fetchMeets(seasonId), fetchBrackets(seasonId, { kind: "tournament" })]).then(
      ([meets, tournaments]) => {
        if (!live) return;
        const now = Date.now();
        setLoaded({
          seasonId,
          links: [
            ...meets.items.map((meet) => ({
              href: meetPagePath(seasonId, meet.id), text: meet.name, kind: "meet" as const, isNew: addedLately(meet.createdAt, now),
            })),
            ...tournaments.items.map((t) => ({
              href: tournamentPagePath(t.id), text: t.name, kind: "tournament" as const, isNew: addedLately(t.createdAt, now),
            })),
          ],
        });
      },
      (err) => {
        console.error(`Failed to load the special games of ${seasonId}:`, err);
        if (live) setLoaded({ seasonId, links: [] });
      }
    );
    return () => {
      live = false;
    };
  }, [wanted, seasonId, have]);

  return have && loaded ? loaded.links : null;
}
