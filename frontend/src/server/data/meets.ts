// Meets: seasons/{seasonId}/meets/{meetId}, a special game scored by
// finishing place (cross country) with its races and runners in the one doc.
// Written by services/meets.ts; the id is a slug of the name.
import "server-only";
import type { DocumentReference } from "firebase-admin/firestore";
import { adminDb } from "../firebaseAdmin";
import { paths } from "@/lib/paths";
import type { MeetDoc, WithId } from "@/types/firestore";
import { withId } from "./util";

export function meetRef(seasonId: string, id: string): DocumentReference<MeetDoc> {
  return adminDb.doc(paths.meet(seasonId, id)) as DocumentReference<MeetDoc>;
}

export async function getMeet(seasonId: string, id: string): Promise<WithId<MeetDoc> | null> {
  const snap = await meetRef(seasonId, id).get();
  return snap.exists ? withId<MeetDoc>(snap) : null;
}

/** A season's meets, unsorted. */
export async function listMeets(seasonId: string): Promise<WithId<MeetDoc>[]> {
  const snap = await adminDb.collection(paths.meets(seasonId)).get();
  return snap.docs.map((d) => withId<MeetDoc>(d));
}
