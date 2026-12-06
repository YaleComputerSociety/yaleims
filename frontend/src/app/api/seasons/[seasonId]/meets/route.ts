import { ApiError } from "@/lib/api/core";
import { meetInputSchema, toMeetSummary, type MeetList } from "@/lib/api/meets";
import { authorize, can, requireCurrentSeason } from "@/server/auth";
import { listMeets } from "@/server/data/meets";
import { created, ok, readBody, route } from "@/server/http";
import { createMeet } from "@/server/services/meets";

type Params = { seasonId: string };

/** The season's meets, the latest first (undated ones by when they were added), without runners (public). */
export const GET = route<Params>(async (req, { params }) => {
  const { seasonId } = await params;
  const meets = (await listMeets(seasonId)).sort(
    (a, b) => (b.date ?? "").localeCompare(a.date ?? "") || b.createdAt.toMillis() - a.createdAt.toMillis()
  );
  return ok({ items: meets.map(toMeetSummary), total: meets.length } satisfies MeetList);
});

/** Creates a meet with its results (supervisors, current season; audit-logged). */
export const POST = route<Params>(async (req, { params }) => {
  const { seasonId } = await params;
  const viewer = await authorize(can.editSchedule);
  await requireCurrentSeason(seasonId);
  const meet = await readBody(req, meetInputSchema);
  const result = await createMeet(seasonId, meet, await viewer.actor());
  switch (result.status) {
    case "created":
      return created({ id: result.id });
    case "exists":
      throw new ApiError("conflict", "A special game with that name already exists this season.");
    case "bad-input":
      throw new ApiError("bad-request", `${result.error}.`);
  }
});
