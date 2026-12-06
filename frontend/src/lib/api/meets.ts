// The meets API: a season's special games scored by finishing place (cross
// country), under /api/seasons/{seasonId}/meets. A meet is saved whole: its
// races with every runner. Team scores are never sent or stored; both sides
// work them out from the entries (lib/meets.ts).
import { z } from "zod";
import { DEFAULT_SCORERS, raceIdOf, raceProblems, scoreRace } from "@/lib/meets";
import type { MeetDoc, RaceDivision, WithId } from "@/types/firestore";
import { collegeIdSchema } from "./colleges";
import { request, url, type Json } from "./core";

export type Meet = Json<WithId<MeetDoc>>;

/** A race in the list: who ran, and the colleges ranked 1 to 3 (more on a tie). */
export interface RaceSummary {
  id: string;
  distance: string;
  division: RaceDivision;
  finisherCount: number;
  podium: { collegeId: string; rank: number; points: number }[];
}

export interface MeetSummary {
  id: string;
  seasonId: string;
  name: string;
  date: string | null;
  location: string | null;
  /** When its results were first saved (the menu marks a meet new for a week). */
  createdAt: string;
  races: RaceSummary[];
}

/** GET /api/seasons/{s}/meets (public): the latest first, without runners. */
export interface MeetList {
  items: MeetSummary[];
  total: number;
}

/**
 * GET /api/seasons/{s}/meets/{meetId} (public): the meet with every race's
 * entries. Runners' names only for those who may see a game's participants
 * (`namesVisible`; lib/participants.ts); for anyone else each name is null.
 */
export interface MeetDetail extends Meet {
  namesVisible: boolean;
}

export function toMeetSummary(meet: WithId<MeetDoc>): MeetSummary {
  return {
    id: meet.id,
    seasonId: meet.seasonId,
    name: meet.name,
    date: meet.date,
    location: meet.location,
    createdAt: meet.createdAt.toDate().toISOString(),
    races: meet.races.map((race) => {
      const { finisherCount, teams } = scoreRace(race, meet.scorers);
      return {
        id: race.id,
        distance: race.distance,
        division: race.division,
        finisherCount,
        podium: teams.filter((t) => t.rank <= 3).map(({ collegeId, rank, points }) => ({ collegeId, rank, points })),
      };
    }),
  };
}

// ── Saving (supervisors, current season) ───────────────────────────────────

/** The most runners in one race. */
export const MAX_RACE_ENTRIES = 500;

export const raceEntrySchema = z.strictObject({
  /** null: did not finish. */
  place: z.number().int().min(1).max(MAX_RACE_ENTRIES).nullable(),
  bib: z.number().int().min(0).max(99999).nullable(),
  name: z.string().trim().min(1).max(100).nullable(),
  collegeId: collegeIdSchema,
});

export const raceSchema = z
  .strictObject({
    distance: z.string().trim().min(1).max(40),
    division: z.enum(["men", "women", "open"]),
    entries: z.array(raceEntrySchema).min(1).max(MAX_RACE_ENTRIES),
  })
  .superRefine((race, ctx) => {
    for (const message of raceProblems(race)) ctx.addIssue({ code: "custom", path: ["entries"], message });
  });
export type RaceInput = z.infer<typeof raceSchema>;

/**
 * POST /api/seasons/{s}/meets creates a meet (its id is a slug of the name;
 * 409 if the season has one). PUT …/meets/{meetId} replaces everything about
 * one: how a corrected results sheet is uploaded again.
 */
export const meetInputSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(100),
    date: z.iso.date().nullable(),
    location: z.string().trim().min(1).max(200).nullable(),
    scorers: z.number().int().min(1).max(10).default(DEFAULT_SCORERS),
    races: z.array(raceSchema).min(1).max(12),
  })
  .superRefine((meet, ctx) => {
    const ids = meet.races.map((race) => raceIdOf(race.distance, race.division));
    ids.forEach((id, i) => {
      if (!id) ctx.addIssue({ code: "custom", path: ["races", i, "distance"], message: "The distance must contain letters or numbers" });
      else if (ids.indexOf(id) !== i) ctx.addIssue({ code: "custom", path: ["races", i], message: "The same race is listed twice" });
    });
  });
export type MeetInput = z.input<typeof meetInputSchema>;

export const fetchMeets = (seasonId: string) => request<MeetList>("GET", url`/api/seasons/${seasonId}/meets`);

export const fetchMeet = (seasonId: string, meetId: string) =>
  request<MeetDetail>("GET", url`/api/seasons/${seasonId}/meets/${meetId}`);

export const createMeet = (seasonId: string, meet: MeetInput) =>
  request<{ id: string }>("POST", url`/api/seasons/${seasonId}/meets`, { body: meet });

export const replaceMeet = (seasonId: string, meetId: string, meet: MeetInput) =>
  request<void>("PUT", url`/api/seasons/${seasonId}/meets/${meetId}`, { body: meet });

export const deleteMeet = (seasonId: string, meetId: string) =>
  request<void>("DELETE", url`/api/seasons/${seasonId}/meets/${meetId}`);
