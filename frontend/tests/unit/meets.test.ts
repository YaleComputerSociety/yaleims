// Meets (special games scored by finishing place): team scores from a race's
// entries (lib/meets.ts), the results CSV (lib/csv/meet.ts) and the upload's
// checks (lib/api/meets.ts).
import { describe, expect, it } from "vitest";
import { meetInputSchema, toMeetSummary } from "@/lib/api/meets";
import { parseMeetCsv } from "@/lib/csv/meet";
import { finishersOf, meetCollegeIds, raceProblems, runnerLabel, scoreRace, withoutNames } from "@/lib/meets";
import type { MeetDoc, RaceEntry, WithId } from "@/types/firestore";

/** A race from the colleges of its finishers in place order (runner n wears bib 100 + n). */
const race = (colleges: string, extra: RaceEntry[] = []) => ({
  entries: [
    ...colleges.split(" ").map((collegeId, i): RaceEntry => ({ place: i + 1, bib: 101 + i, name: `Runner ${i + 1}`, collegeId })),
    ...extra,
  ],
});

// The colleges of the 44 finishers of the 2026 men's 1 mile, in place order
// (no names or bibs), with the team scores its results sheet shows.
const MENS_MILE =
  "BK ES MY BK DC ES GH SM GH SY BK MY ES TD ES MY MY BF MY GH BK BF TD SY SY BF SY TD TD DC ES SY TD MY SY JE DC ES ES DC BF BF TD TD";

describe("scoreRace", () => {
  it("scores each college's first four finishers; a missing one scores the place after the last finisher", () => {
    const { finisherCount, penaltyPlace, teams } = scoreRace(race(MENS_MILE), 4);
    expect([finisherCount, penaltyPlace]).toEqual([44, 45]);
    expect(teams.map((t) => [t.rank, t.collegeId, t.points])).toEqual([
      [1, "ES", 36], [2, "BK", 37], [3, "MY", 48], [4, "GH", 81], [5, "SY", 86],
      [6, "TD", 94], [7, "BF", 107], [8, "DC", 112], [9, "SM", 143], [10, "JE", 171],
    ]);
    const stiles = teams[0];
    expect(stiles.runners.map((r) => [r.place, r.scores])).toEqual([
      [2, true], [6, true], [13, true], [15, true], [31, false], [38, false], [39, false],
    ]);
    expect(teams.find((t) => t.collegeId === "GH")).toMatchObject({ missing: 1, points: 7 + 9 + 20 + 45 });
    expect(teams.find((t) => t.collegeId === "SM")).toMatchObject({ missing: 3, points: 8 + 3 * 45 });
  });
  it("leaves out those who did not finish, and colleges without a finisher", () => {
    const dnf: RaceEntry = { place: null, bib: 9, name: null, collegeId: "TC" };
    const { finisherCount, teams } = scoreRace(race("BF BK", [dnf]), 1);
    expect(finisherCount).toBe(2);
    expect(teams.map((t) => t.collegeId)).toEqual(["BF", "BK"]);
  });
  it("gives equal totals the same rank, the college whose first runner led listed first", () => {
    // BK 2 + 3 = 5 and BF 1 + 4 = 5, then MC 5 + 7 (the place after the last finisher).
    const { teams } = scoreRace(race("BF BK BK BF MC"), 2);
    expect(teams.map((t) => [t.rank, t.collegeId, t.points])).toEqual([[1, "BF", 5], [1, "BK", 5], [3, "MC", 11]]);
  });
  it("reads entries in any order", () => {
    const shuffled = { entries: [...race("BF BK MC").entries].reverse() };
    expect(finishersOf(shuffled).map((f) => f.collegeId)).toEqual(["BF", "BK", "MC"]);
  });
});

describe("raceProblems", () => {
  const entry = (place: number | null, bib: number | null, name: string | null = "A"): RaceEntry => ({ place, bib, name, collegeId: "BF" });
  it("finds nothing wrong with places 1…n and distinct bibs", () => {
    expect(raceProblems(race(MENS_MILE))).toEqual([]);
    expect(raceProblems({ entries: [entry(1, null), entry(2, null), entry(null, 7)] })).toEqual([]);
  });
  it("names a repeated place, a skipped place, a repeated bib and a runner without name or bib", () => {
    expect(raceProblems({ entries: [entry(1, 1), entry(2, 2), entry(2, 3)] })).toEqual([
      "Place 2 is given to more than one runner",
      "3 finishers, but no one has place 3",
    ]);
    expect(raceProblems({ entries: [entry(1, 28), entry(2, 28)] })).toEqual(["Bib 28 is on more than one row"]);
    expect(raceProblems({ entries: [entry(1, null, null)] })).toEqual(["A runner has neither a name nor a bib"]);
  });
});

describe("names", () => {
  const meet = { races: [{ id: "r", distance: "5K", division: "men" as const, ...race("BF BK BF") }] };
  it("lists the colleges that ran, and hides names but not bibs", () => {
    expect(meetCollegeIds(meet)).toEqual(["BF", "BK"]);
    const hidden = withoutNames(meet).races[0].entries;
    expect(hidden.map((e) => [e.name, e.bib])).toEqual([[null, 101], [null, 102], [null, 103]]);
    expect(meet.races[0].entries[0].name).toBe("Runner 1");
  });
  it("shows a runner by name, else by bib", () => {
    expect(runnerLabel({ name: "Wren Abbott", bib: 4 })).toBe("Wren Abbott");
    expect(runnerLabel({ name: null, bib: 89 })).toBe("Bib 89");
  });
});

describe("results CSV", () => {
  // The sheet's shape: a title row per division, the "Last Place" marker, and its own team table to the right.
  const sheet = [
    "Place,First + Last Name (ex. John Smith),Bib Number,Division,Race Distance,Residential College ,,Team Results,,",
    "Men's 5k,,,,,,,,,",
    "1,Wren Abbott,24,Men's,5K,BF,,Men's 5k,College,Points (Top 4 Runners)",
    "2,,96,Men's,5K,ES (Stiles,,1st,DC,52",
    "DNF,Kai Baker,13,Men's,5K,BR (Branford),,,,",
    "3,Last Place ,,,,,,,,",
    ",,,,,,,,,",
    "Women's 5k,,,,,,,,,",
    '1,"Diaz, Noor",286,Women\'s,5k,JE (Johnathan Edwards),,,,',
  ].join("\n");
  const parse = (...texts: string[]) => parseMeetCsv(texts.map((text, i) => ({ name: `file${i + 1}.csv`, text })));

  it("reads the runners into races by distance and division", () => {
    expect(parse(sheet)).toEqual({
      problems: [],
      races: [
        {
          distance: "5K", division: "men", entries: [
            { place: 1, bib: 24, name: "Wren Abbott", collegeId: "BF" },
            { place: 2, bib: 96, name: null, collegeId: "ES" },
            { place: null, bib: 13, name: "Kai Baker", collegeId: "BR" },
          ],
        },
        { distance: "5K", division: "women", entries: [{ place: 1, bib: 286, name: "Diaz, Noor", collegeId: "JE" }] },
      ],
    });
  });
  it("joins the tabs of a meet", () => {
    const mile = "Place,Name,Bib,Division,Race Distance,College\n1,A,1,Women's,1 mile,Morse";
    expect(parse(sheet, mile).races.map((r) => [r.distance, r.division, r.entries.length])).toEqual([
      ["5K", "men", 3], ["5K", "women", 1], ["1 Mile", "women", 1],
    ]);
  });
  it("lists every problem: unreadable rows, then each race's", () => {
    const head = "Place,Name,Bib,Division,Race Distance,College";
    const { problems } = parse(`${head}\n1,A,28,Men's,5K,PC\n2,A Z,28,Men's,5K,PC\nfirst,B,x,Boys,5K,Yale\n4,C,5,Men's,5K,BF`, "Bib,Name\n1,A");
    expect(problems).toEqual([
      'file1.csv, row 4: the place is "first" (a number, or DNF); the division is "Boys" (Men\'s or Women\'s); "Yale" isn\'t a college; the bib is "x" (a number).',
      "file2.csv: missing column(s): place, division, distance, college. Upload a results tab downloaded as CSV.",
      "Men's 5K: 3 finishers, but no one has place 3.",
      "Men's 5K: Bib 28 is on more than one row.",
    ]);
    expect(parse(head).problems).toEqual(["No runners found in the file(s)."]);
  });
});

describe("the upload's checks", () => {
  const input = { name: "IM Cross Country", date: "2026-10-28", location: null, races: [{ distance: "5K", division: "men", ...race("BF BK") }] };
  it("accepts a meet, with four scorers unless it says otherwise", () => {
    expect(meetInputSchema.parse(input).scorers).toBe(4);
  });
  it("refuses a race with a problem, a repeated race, an unknown college and a bad date", () => {
    const bad = (change: object) => meetInputSchema.safeParse({ ...input, ...change }).error?.issues[0].message;
    const twice = race("BF BK");
    twice.entries[1].place = 1;
    expect(bad({ races: [{ distance: "5K", division: "men", ...twice }] })).toBe("Place 1 is given to more than one runner");
    expect(bad({ races: [input.races[0], { ...input.races[0], distance: "5k" }] })).toBe("The same race is listed twice");
    expect(bad({ races: [{ distance: "5K", division: "men", ...race("XX") }] })).toBe("Unknown college");
    expect(bad({ date: "10/28" })).toBeTruthy();
    expect(bad({ races: [] })).toBeTruthy();
  });
});

describe("toMeetSummary", () => {
  it("has each race's finisher count and the colleges ranked 1 to 3, without runners", () => {
    const meet = {
      id: "im-cross-country", seasonId: "2026-2027", name: "IM Cross Country", date: "2026-10-28", location: null, scorers: 1,
      createdAt: { toDate: () => new Date("2026-10-29T15:00:00Z") },
      races: [{ id: "5k-men", distance: "5K", division: "men", ...race("BF BK MC TD") }],
    } as unknown as WithId<MeetDoc>;
    expect(toMeetSummary(meet)).toEqual({
      id: "im-cross-country", seasonId: "2026-2027", name: "IM Cross Country", date: "2026-10-28", location: null,
      createdAt: "2026-10-29T15:00:00.000Z",
      races: [{
        id: "5k-men", distance: "5K", division: "men", finisherCount: 4,
        podium: [{ collegeId: "BF", rank: 1, points: 1 }, { collegeId: "BK", rank: 2, points: 2 }, { collegeId: "MC", rank: 3, points: 3 }],
      }],
    });
  });
});
