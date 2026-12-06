// A season's meets (special games scored by finishing place): the public
// list and detail, who sees runners' names, and saving results.
import { beforeAll, describe, expect, it } from "vitest";
import type { MeetDetail, MeetSummary } from "@/lib/api/meets";
import { scoreRace } from "@/lib/meets";
import { api, db, people, seasons, sessionFor } from "./helpers";

let current: string, previous: string;
beforeAll(async () => {
  ({ current, previous } = await seasons());
});
const admin = () => sessionFor(people.admin);
const supervisor = () => sessionFor(people.supervisor);
const player = () => sessionFor(people.student(3, 6));
/** Signed in, but not a player this season (no other test gives them a player doc). */
const outsider = () => sessionFor("meets-outsider@example.edu");

const SEEDED = "im-cross-country";
const names = (meet: MeetDetail) => meet.races.flatMap((race) => race.entries.map((e) => e.name));

describe("GET /api/seasons/{s}/meets", () => {
  it("lists the season's meets with each race's podium, without runners (public)", async () => {
    const r = await api("GET", `/api/seasons/${current}/meets`, undefined, { origin: null });
    expect(r.status).toBe(200);
    expect(r.body.total).toBe(r.body.items.length);
    const meet = r.body.items.find((m: MeetSummary) => m.id === SEEDED) as MeetSummary;
    expect(meet).toMatchObject({ name: "IM Cross Country", seasonId: current, location: "Yale Golf Course" });
    expect(Date.parse(meet.createdAt)).toBeLessThanOrEqual(Date.now());
    expect(meet.races.map((race) => race.id)).toEqual(["5k-men", "5k-women", "1-mile-men", "1-mile-women"]);
    for (const race of meet.races) {
      expect(race).not.toHaveProperty("entries");
      expect(race.finisherCount).toBeGreaterThan(0);
      expect(race.podium[0]).toMatchObject({ rank: 1 });
    }
    expect((await api("GET", `/api/seasons/${previous}/meets`)).body).toEqual({ items: [], total: 0 });
  });
});

describe("GET /api/seasons/{s}/meets/{m}", () => {
  const path = () => `/api/seasons/${current}/meets/${SEEDED}`;

  it("has every race's entries, finishers in place order, and no stored team scores", async () => {
    const r = await api("GET", path(), undefined, { session: player() });
    expect(r.status).toBe(200);
    const meet = r.body as MeetDetail;
    expect(meet).toMatchObject({ id: SEEDED, scorers: 4, namesVisible: true });
    for (const race of meet.races) {
      const places = race.entries.flatMap((e) => (e.place === null ? [] : [e.place]));
      expect(places).toEqual(places.map((_, i) => i + 1));
      expect(race.entries.at(-1)!.place).toBeNull(); // the seed's runner who did not finish
      expect(race).not.toHaveProperty("standings");
    }
    // The list's podium is what the entries score.
    const summary = (await api("GET", `/api/seasons/${current}/meets`)).body.items.find((m: MeetSummary) => m.id === SEEDED) as MeetSummary;
    const winner = scoreRace(meet.races[0], meet.scorers).teams[0];
    expect(summary.races[0].podium[0]).toEqual({ collegeId: winner.collegeId, rank: 1, points: winner.points });
  });
  it("shows runners' names to the season's players and supervisors only", async () => {
    for (const session of [player(), supervisor(), admin()]) {
      const meet = (await api("GET", path(), undefined, { session })).body as MeetDetail;
      expect(meet.namesVisible).toBe(true);
      expect(names(meet).some((name) => name !== null)).toBe(true);
    }
    for (const session of [undefined, outsider()]) {
      const meet = (await api("GET", path(), undefined, { session })).body as MeetDetail;
      expect(meet.namesVisible).toBe(false);
      expect(names(meet).every((name) => name === null)).toBe(true);
      expect(meet.races[0].entries[0].bib).not.toBeNull();
    }
  });
  it("is 404 for an unknown meet", async () => {
    expect((await api("GET", `/api/seasons/${current}/meets/nope`)).status).toBe(404);
  });
});

describe("POST, PUT and DELETE /api/seasons/{s}/meets", () => {
  const entry = (place: number | null, bib: number, collegeId: string, name: string | null = `Runner ${bib}`) => ({ place, bib, name, collegeId });
  const meet = {
    name: "Test Fun Run",
    date: "2026-11-01",
    location: null,
    races: [{ distance: "1 mile", division: "women", entries: [entry(2, 2, "BK"), entry(null, 9, "MC"), entry(1, 1, "BF"), entry(3, 3, "BF", null)] }],
  };
  const create = (season: string, body: unknown, session?: string) => api("POST", `/api/seasons/${season}/meets`, body, { session });
  const path = () => `/api/seasons/${current}/meets/test-fun-run`;
  const stored = async () => (await db.doc(`seasons/${current}/meets/test-fun-run`).get()).data();

  it("is for supervisors, in the current season", async () => {
    expect((await create(current, meet)).status).toBe(401);
    expect((await create(current, meet, player())).status).toBe(403);
    expect((await create(previous, meet, admin())).status).toBe(409);
    expect((await api("PUT", path(), meet, { session: player() })).status).toBe(403);
    expect((await api("DELETE", path(), undefined, { session: player() })).status).toBe(403);
  });
  it("refuses results that can't be scored, and a nameless meet", async () => {
    const withEntries = (entries: unknown[]) => ({ ...meet, races: [{ ...meet.races[0], entries }] });
    const repeatedPlace = await create(current, withEntries([entry(1, 1, "BF"), entry(1, 2, "BK")]), admin());
    expect(repeatedPlace).toMatchObject({ status: 400, body: { error: { message: "races.0.entries: Place 1 is given to more than one runner" } } });
    expect((await create(current, withEntries([entry(1, 1, "BF"), entry(3, 2, "BK")]), admin())).status).toBe(400);
    expect((await create(current, withEntries([entry(1, 7, "BF"), entry(2, 7, "BK")]), admin())).status).toBe(400);
    expect((await create(current, withEntries([entry(1, 1, "XX")]), admin())).status).toBe(400);
    expect((await create(current, { ...meet, races: [meet.races[0], meet.races[0]] }, admin())).status).toBe(400);
    expect((await create(current, { ...meet, name: "!!!" }, admin())).status).toBe(400);
    expect((await create(current, { ...meet, standings: [] }, admin())).status).toBe(400);
    expect(await stored()).toBeUndefined();
  });
  it("creates a meet: finishers stored in place order, and the standings untouched", async () => {
    const points = async () => (await db.collection(`seasons/${current}/colleges`).get()).docs.map((d) => [d.id, d.data().points]);
    const before = await points();
    expect(await create(current, meet, supervisor())).toMatchObject({ status: 201, body: { id: "test-fun-run" } });
    const doc = (await stored())!;
    expect(doc).toMatchObject({ seasonId: current, name: "Test Fun Run", date: "2026-11-01", location: null, scorers: 4, updatedBy: people.supervisor });
    expect(doc.races).toEqual([{
      id: "1-mile-women", distance: "1 mile", division: "women",
      entries: [entry(1, 1, "BF"), entry(2, 2, "BK"), entry(3, 3, "BF", null), entry(null, 9, "MC")],
    }]);
    expect(await points()).toEqual(before);
    expect((await create(current, meet, admin())).status).toBe(409);
  });
  it("replaces a meet with a corrected upload, keeping the earlier results in the audit log", async () => {
    const corrected = { ...meet, name: "Test Fun Run (corrected)", scorers: 2, races: [{ ...meet.races[0], entries: [entry(1, 2, "BK"), entry(2, 1, "BF")] }] };
    expect((await api("PUT", `/api/seasons/${current}/meets/nope`, corrected, { session: admin() })).status).toBe(404);
    const created = (await stored())!;
    expect((await api("PUT", path(), corrected, { session: admin() })).status).toBe(204);
    const doc = (await stored())!;
    expect(doc).toMatchObject({ name: "Test Fun Run (corrected)", scorers: 2, updatedBy: people.admin });
    expect(doc.createdAt.toMillis()).toBe(created.createdAt.toMillis());
    expect(doc.races[0].entries.map((e: { collegeId: string }) => e.collegeId)).toEqual(["BK", "BF"]);

    const log = await db.collection(`seasons/${current}/auditLog`).where("action", "==", "replaceMeet").get();
    expect(log.size).toBe(1);
    const kept = log.docs[0].data().before[`seasons/${current}/meets/test-fun-run`];
    expect(kept.name).toBe("Test Fun Run");
    expect(kept.races[0].entries).toHaveLength(4);
  });
  it("deletes a meet", async () => {
    expect((await api("DELETE", path(), undefined, { session: admin() })).status).toBe(204);
    expect(await stored()).toBeUndefined();
    expect((await api("DELETE", path(), undefined, { session: admin() })).status).toBe(404);
    expect((await api("GET", path())).status).toBe(404);
  });
});
