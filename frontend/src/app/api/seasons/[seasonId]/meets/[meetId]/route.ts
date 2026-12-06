import { ApiError, toJson } from "@/lib/api/core";
import { meetInputSchema, type MeetDetail } from "@/lib/api/meets";
import { meetCollegeIds, withoutNames } from "@/lib/meets";
import { seesParticipants } from "@/lib/participants";
import type { MeetDoc } from "@/types/firestore";
import { authorize, can, getViewer, requireCurrentSeason } from "@/server/auth";
import { getMeet } from "@/server/data/meets";
import { getPlayer } from "@/server/data/players";
import { noContent, ok, readBody, route } from "@/server/http";
import { deleteMeet, replaceMeet } from "@/server/services/meets";

type Params = { seasonId: string; meetId: string };

const notFound = () => new ApiError("not-found", "No such special game this season.");

/**
 * Whether the caller sees the runners' names: the rule for a game's
 * participants (lib/participants.ts), with every college that ran as a side.
 * So supervisors, admins and that season's players of those colleges do;
 * signed-out visitors don't.
 */
async function seesNames(seasonId: string, meet: MeetDoc): Promise<boolean> {
  const viewer = await getViewer();
  if (!viewer) return false;
  const [staff, player] = await Promise.all([can.takeAttendance(viewer), getPlayer(seasonId, viewer.userId)]);
  return seesParticipants(
    { staff, collegeId: player?.collegeId ?? null, onGame: false },
    { collegeIds: meetCollegeIds(meet) }
  );
}

/** The meet with its races and runners (public; the names only for those who may see them). */
export const GET = route<Params>(async (req, { params }) => {
  const { seasonId, meetId } = await params;
  const meet = await getMeet(seasonId, meetId);
  if (!meet) throw notFound();
  const namesVisible = await seesNames(seasonId, meet);
  return ok({ ...toJson(namesVisible ? meet : withoutNames(meet)), namesVisible } satisfies MeetDetail);
});

/** Replaces the meet's details and results (supervisors, current season; audit-logged). */
export const PUT = route<Params>(async (req, { params }) => {
  const { seasonId, meetId } = await params;
  const viewer = await authorize(can.editSchedule);
  await requireCurrentSeason(seasonId);
  const meet = await readBody(req, meetInputSchema);
  if (!(await replaceMeet(seasonId, meetId, meet, await viewer.actor()))) throw notFound();
  return noContent();
});

/** Deletes the meet and its results (supervisors, current season; audit-logged). */
export const DELETE = route<Params>(async (req, { params }) => {
  const { seasonId, meetId } = await params;
  const viewer = await authorize(can.editSchedule);
  await requireCurrentSeason(seasonId);
  if (!(await deleteMeet(seasonId, meetId, await viewer.actor()))) throw notFound();
  return noContent();
});
