// Meets: special games whose colleges are ranked by their runners' finishing
// places (cross country). Pure, shared by the server and the pages: the
// upload is checked with raceProblems, and every team score anyone sees
// comes from scoreRace, worked out from the stored entries. Nobody types a
// team score in, so it can't disagree with the places.
//
// The scoring, as the IM cross country results sheet does it: a college's
// first `scorers` finishers each score their place. For each scorer a college
// is short of it scores the place after the last finisher. The lowest total
// wins, equal totals share a rank, and a college with no finisher isn't
// ranked.
import type { MeetDoc, MeetRace, RaceDivision, RaceEntry } from "../types/firestore";
import { slugify } from "./slug";

/** How many of a college's finishers score, unless the meet says otherwise. */
export const DEFAULT_SCORERS = 4;

export const DIVISION_LABELS: Record<RaceDivision, string> = { men: "Men's", women: "Women's", open: "Open" };

/** A race's id in its meet: "1 Mile", "men" → "1-mile-men". */
export const raceIdOf = (distance: string, division: RaceDivision) => slugify(`${distance} ${division}`);

/** A meet's results page. */
export const meetPagePath = (seasonId: string, meetId: string) =>
  `/special-games/${encodeURIComponent(seasonId)}/${encodeURIComponent(meetId)}`;

/** "Men's 1 Mile". */
export const raceLabel = (race: Pick<MeetRace, "distance" | "division">) =>
  `${DIVISION_LABELS[race.division]} ${race.distance}`;

type Entries = { entries: RaceEntry[] };
export type Finisher = RaceEntry & { place: number };

/** The race's finishers, first place first. */
export function finishersOf(race: Entries): Finisher[] {
  return race.entries.filter((e): e is Finisher => e.place !== null).sort((a, b) => a.place - b.place);
}

// ── Team scores ────────────────────────────────────────────────────────────

/** A college's finisher; `scores`: one of its first `scorers`. */
export type TeamRunner = Finisher & { scores: boolean };

export interface TeamScore {
  collegeId: string;
  /** 1 for the lowest total; equal totals share a rank. */
  rank: number;
  points: number;
  /** The college's finishers, first place first. */
  runners: TeamRunner[];
  /** The scorers it was short of; each scored the race's penaltyPlace. */
  missing: number;
}

export interface RaceStandings {
  finisherCount: number;
  /** What a missing scorer scores: the place after the last finisher. */
  penaltyPlace: number;
  /** The colleges with a finisher, best first (equal totals: the one whose first runner finished ahead). */
  teams: TeamScore[];
}

export function scoreRace(race: Entries, scorers: number): RaceStandings {
  const finishers = finishersOf(race);
  const penaltyPlace = finishers.length + 1;
  const byCollege = new Map<string, TeamRunner[]>();
  for (const finisher of finishers) {
    const runners = byCollege.get(finisher.collegeId) ?? [];
    runners.push({ ...finisher, scores: runners.length < scorers });
    byCollege.set(finisher.collegeId, runners);
  }
  const teams: TeamScore[] = [...byCollege]
    .map(([collegeId, runners]) => {
      const scoring = runners.filter((r) => r.scores);
      const missing = scorers - scoring.length;
      const points = scoring.reduce((sum, r) => sum + r.place, 0) + missing * penaltyPlace;
      return { collegeId, rank: 0, points, runners, missing };
    })
    .sort((a, b) => a.points - b.points || a.runners[0].place - b.runners[0].place);
  teams.forEach((team, i) => {
    team.rank = i > 0 && teams[i - 1].points === team.points ? teams[i - 1].rank : i + 1;
  });
  return { finisherCount: finishers.length, penaltyPlace, teams };
}

// ── Checks ─────────────────────────────────────────────────────────────────

/**
 * What is wrong with a race's entries, one line each (none: fine). The
 * finishers' places must be 1…n, each once, or a missing scorer's penalty
 * and every place after the mistake would be off; a bib belongs to one runner.
 */
export function raceProblems(race: Entries): string[] {
  const problems: string[] = [];
  const places = finishersOf(race).map((f) => f.place);
  const repeated = (values: number[]) => [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
  for (const place of repeated(places)) problems.push(`Place ${place} is given to more than one runner`);
  const taken = new Set(places);
  const absent = places.map((_, i) => i + 1).filter((place) => !taken.has(place));
  if (absent.length > 0) {
    problems.push(`${places.length} finishers, but no one has place ${absent.slice(0, 5).join(", ")}${absent.length > 5 ? "…" : ""}`);
  }
  const bibs = race.entries.flatMap((e) => (e.bib === null ? [] : [e.bib]));
  for (const bib of repeated(bibs)) problems.push(`Bib ${bib} is on more than one row`);
  if (race.entries.some((e) => e.bib === null && e.name === null)) problems.push("A runner has neither a name nor a bib");
  return problems;
}

// ── Names ──────────────────────────────────────────────────────────────────

/** The colleges with a runner in the meet. */
export function meetCollegeIds(meet: Pick<MeetDoc, "races">): string[] {
  return [...new Set(meet.races.flatMap((race) => race.entries.map((e) => e.collegeId)))];
}

/** The meet without its runners' names, for a viewer who may not see them (the bibs stay). */
export function withoutNames<M extends Pick<MeetDoc, "races">>(meet: M): M {
  return {
    ...meet,
    races: meet.races.map((race) => ({ ...race, entries: race.entries.map((e) => ({ ...e, name: null })) })),
  };
}

/** How a runner reads on the pages: their name, else their bib. */
export function runnerLabel(entry: Pick<RaceEntry, "name" | "bib">): string {
  return entry.name ?? (entry.bib === null ? "Runner" : `Bib ${entry.bib}`);
}
