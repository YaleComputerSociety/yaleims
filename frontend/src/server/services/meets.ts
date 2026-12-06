// Saving a meet's results (special games scored by finishing place): create,
// replace with a corrected upload, delete. Each is one audit-logged
// transaction; a replace or delete keeps the meet as it was in the log, so
// an upload over the wrong meet can be put back. Nothing here touches the
// Tyng standings: a meet awards no points yet.
import "server-only";
import { Timestamp } from "firebase-admin/firestore";
import type { z } from "zod";
import type { meetInputSchema } from "@/lib/api/meets";
import { raceIdOf } from "@/lib/meets";
import { slugify } from "@/lib/slug";
import type { MeetDoc, MeetRace } from "@/types/firestore";
import { logAction, type Actor } from "../data/auditLog";
import { meetRef } from "../data/meets";
import { runTransaction } from "../data/util";

/** A meet as a validated upload has it. */
type ParsedMeet = z.output<typeof meetInputSchema>;

/** The stored races: ids from distance and division, finishers in place order, then the rest. */
function racesOf(input: ParsedMeet): MeetRace[] {
  return input.races.map((race) => ({
    id: raceIdOf(race.distance, race.division),
    distance: race.distance,
    division: race.division,
    entries: [
      ...race.entries.filter((e) => e.place !== null).sort((a, b) => a.place! - b.place!),
      ...race.entries.filter((e) => e.place === null),
    ],
  }));
}

export type CreateResult = { status: "created"; id: string } | { status: "exists" } | { status: "bad-input"; error: string };

/** Creates the season's meet named `input.name`. */
export async function createMeet(seasonId: string, input: ParsedMeet, actor: Actor): Promise<CreateResult> {
  const id = slugify(input.name);
  if (!id) return { status: "bad-input", error: "The name must contain letters or numbers" };
  const ref = meetRef(seasonId, id);
  const now = Timestamp.now();
  const doc: MeetDoc = {
    seasonId,
    name: input.name,
    date: input.date,
    location: input.location,
    scorers: input.scorers,
    races: racesOf(input),
    createdAt: now,
    updatedAt: now,
    updatedBy: actor.userId,
  };
  return runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return { status: "exists" } as const;
    tx.create(ref, doc);
    logAction(tx, seasonId, { actor, action: "createMeet", params: { meetId: id, ...input }, changed: [], created: [ref] });
    return { status: "created", id } as const;
  });
}

/** Replaces a meet's details and results; its id stays (also when the name changes). False: no such meet. */
export async function replaceMeet(seasonId: string, meetId: string, input: ParsedMeet, actor: Actor): Promise<boolean> {
  const ref = meetRef(seasonId, meetId);
  return runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const before = snap.data();
    if (!before) return false;
    const doc: MeetDoc = {
      seasonId,
      name: input.name,
      date: input.date,
      location: input.location,
      scorers: input.scorers,
      races: racesOf(input),
      createdAt: before.createdAt,
      updatedAt: Timestamp.now(),
      updatedBy: actor.userId,
    };
    tx.set(ref, doc);
    logAction(tx, seasonId, { actor, action: "replaceMeet", params: { meetId, ...input }, changed: [snap] });
    return true;
  });
}

/** Deletes a meet with its results. False: no such meet. */
export async function deleteMeet(seasonId: string, meetId: string, actor: Actor): Promise<boolean> {
  const ref = meetRef(seasonId, meetId);
  return runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    tx.delete(ref);
    logAction(tx, seasonId, { actor, action: "deleteMeet", params: { meetId }, changed: [snap] });
    return true;
  });
}
