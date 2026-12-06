// The meet upload's CSV (Hub → Special Games): the results tabs of the IM
// cross country Google Sheet, each downloaded as CSV ("5K Results", "1 Mile
// Results"). A tab lists a distance's races one after another; every runner's
// row names its division and distance, so the races are found from the rows.
// Title rows ("Men's 5k"), the "Last Place" marker and the sheet's own team
// table beside the rows are skipped: team scores are worked out, not read.
// Used in the browser.
import type { RaceInput } from "../api/meets";
import { COLLEGES, collegeIdOfName } from "../colleges";
import { raceIdOf, raceLabel, raceProblems } from "../meets";
import type { RaceDivision } from "../../types/firestore";
import { splitCsvLine } from "./rows";

/** A column is the first whose heading contains its word ("First + Last Name (ex. John Smith)" → name). */
const COLUMNS = ["place", "name", "bib", "division", "distance", "college"] as const;
type Column = (typeof COLUMNS)[number];

const COLLEGE_IDS: string[] = COLLEGES.map((c) => c.id);

/** "ES (Stiles" → "ES", "Morse" → "MC"; null for an unknown college. */
function collegeIdOf(cell: string): string | null {
  const code = cell.slice(0, 2).toUpperCase();
  if (/^[a-z]{2}(\W|$)/i.test(cell) && COLLEGE_IDS.includes(code)) return code;
  return collegeIdOfName([...COLLEGES], cell);
}

function divisionOf(cell: string): RaceDivision | null {
  if (/^wom[ae]n/i.test(cell)) return "women";
  if (/^m[ae]n/i.test(cell)) return "men";
  return /^(open|co-?ed|mixed)/i.test(cell) ? "open" : null;
}

/** "1 mile" → "1 Mile", "5k" → "5K". */
const distanceOf = (cell: string) =>
  cell.replace(/\s+/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/^(\d+(?:\.\d+)?)k$/i, "$1K");

/**
 * The races of the uploaded results files, with everything wrong in them,
 * one line each: rows that can't be read (named by file and row) and what
 * lib/meets.ts raceProblems finds in a race. The results can be saved only
 * when there are no problems.
 */
export function parseMeetCsv(files: { name: string; text: string }[]): { races: RaceInput[]; problems: string[] } {
  const races = new Map<string, RaceInput>();
  const problems: string[] = [];

  for (const file of files) {
    const lines = file.text.split(/\r?\n/);
    const headerAt = lines.findIndex((line) => line.trim() !== "");
    const header = headerAt === -1 ? [] : splitCsvLine(lines[headerAt]).map((cell) => cell.toLowerCase());
    const at = Object.fromEntries(
      COLUMNS.map((column) => [column, header.findIndex((cell) => cell.includes(column))])
    ) as Record<Column, number>;
    const missing = COLUMNS.filter((column) => at[column] === -1);
    if (missing.length > 0) {
      problems.push(`${file.name}: missing column(s): ${missing.join(", ")}. Upload a results tab downloaded as CSV.`);
      continue;
    }

    for (let i = headerAt + 1; i < lines.length; i++) {
      const cells = splitCsvLine(lines[i]);
      const cell = (column: Column) => cells[at[column]] ?? "";
      // A runner's row has a bib, a division or a college; titles and the "Last Place" marker have none.
      if (!cell("bib") && !cell("division") && !cell("college")) continue;
      const where = `${file.name}, row ${i + 1}`;

      const placeText = cell("place");
      const finished = /^\d+$/.test(placeText);
      const division = divisionOf(cell("division"));
      const distance = distanceOf(cell("distance"));
      const collegeId = collegeIdOf(cell("college"));
      const bibText = cell("bib");
      const rowProblems = [
        !finished && !/^(dnf|dns|dq)$/i.test(placeText) && `the place is "${placeText}" (a number, or DNF)`,
        !division && `the division is "${cell("division")}" (Men's or Women's)`,
        !raceIdOf(distance, "open") && "there is no race distance",
        !collegeId && `"${cell("college")}" isn't a college`,
        bibText !== "" && !/^\d+$/.test(bibText) && `the bib is "${bibText}" (a number)`,
      ].filter((problem): problem is string => !!problem);
      if (rowProblems.length > 0 || !division || !collegeId) {
        problems.push(`${where}: ${rowProblems.join("; ")}.`);
        continue;
      }

      const id = raceIdOf(distance, division);
      const race = races.get(id) ?? { distance, division, entries: [] };
      race.entries.push({
        place: finished ? Number(placeText) : null,
        bib: bibText === "" ? null : Number(bibText),
        name: cell("name") || null,
        collegeId,
      });
      races.set(id, race);
    }
  }

  for (const race of races.values()) {
    for (const problem of raceProblems(race)) problems.push(`${raceLabel(race)}: ${problem}.`);
  }
  if (races.size === 0 && problems.length === 0) problems.push("No runners found in the file(s).");
  return { races: [...races.values()], problems };
}
