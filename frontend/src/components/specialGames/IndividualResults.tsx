"use client";
// Every runner of a race in place order, searchable by name or bib and
// filtered by college, with whether each one counted toward their team's score.
import { useMemo, useState } from "react";
import { COLLEGES, collegeName } from "@/lib/colleges";
import type { RaceStandings } from "@/lib/meets";
import type { MeetRace } from "@/types/firestore";
import { card, CollegeFlag, label, Pill, rowLine, RunnerName } from "./ui";

const grid = "grid grid-cols-[56px_minmax(0,1.6fr)_70px_minmax(0,1.2fr)_120px] gap-3 items-center px-6";
/** Rows shown before "Show all". */
const FIRST_ROWS = 12;

const dot = "w-2.5 h-2.5 rounded-full";
const countsDot = `${dot} bg-green-700 dark:bg-green-400`;
const notCountedDot = `${dot} border-2 border-gray-600 dark:border-gray-400`;

interface Props {
  race: MeetRace;
  standings: RaceStandings;
  scorers: number;
  namesVisible: boolean;
}

export default function IndividualResults({ race, standings, scorers, namesVisible }: Props) {
  const [search, setSearch] = useState("");
  const [collegeId, setCollegeId] = useState("");
  const [showAll, setShowAll] = useState(false);

  /** The places that counted toward a team's score. */
  const scoringPlaces = useMemo(
    () => new Set(standings.teams.flatMap((team) => team.runners.filter((r) => r.scores).map((r) => r.place))),
    [standings]
  );
  const wanted = search.trim().toLowerCase();
  const matching = race.entries.filter(
    (e) =>
      (!collegeId || e.collegeId === collegeId) &&
      (!wanted || (e.name ?? "").toLowerCase().includes(wanted) || String(e.bib ?? "") === wanted)
  );
  const filtering = wanted !== "" || collegeId !== "";
  const shown = showAll || filtering ? matching : matching.slice(0, FIRST_ROWS);

  return (
    <>
      <section aria-label="Filters" className={`${card} px-6 py-3.5 flex flex-col gap-3`}>
        <div className="flex flex-col gap-1 max-w-[400px]">
          <label htmlFor="runner-search" className={label}>{namesVisible ? "Search name or bib number" : "Search bib number"}</label>
          <input
            id="runner-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={namesVisible ? "A name, or a bib like 238" : "e.g. 238"}
            className="text-sm px-3.5 py-2.5 min-h-[44px] border border-blue-200 dark:border-white/10 rounded-[10px] bg-white dark:bg-slate-800 text-gray-900 dark:text-white placeholder:text-gray-600 dark:placeholder:text-gray-400"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 items-center">
          <span className={`${label} mr-1.5`}>College</span>
          <Pill active={collegeId === ""} onClick={() => setCollegeId("")}>All</Pill>
          {COLLEGES.map((c) => (
            <Pill key={c.id} active={collegeId === c.id} onClick={() => setCollegeId(c.id)}>{c.id}</Pill>
          ))}
        </div>
      </section>

      <section aria-label="Results table" className={`${card} overflow-x-auto`}>
        <div className="min-w-[600px]">
          <div className={`${grid} py-3 ${label}`}>
            <span>Place</span><span>Runner</span><span>Bib</span><span>College</span><span>Team score</span>
          </div>
          {shown.map((entry, i) => (
            <div key={`${entry.place}-${entry.bib}-${i}`} className={`${grid} py-2.5 ${rowLine}`}>
              <span className="text-lg font-extrabold tabular-nums text-gray-900 dark:text-white">{entry.place ?? "DNF"}</span>
              <span className="font-semibold text-sm text-gray-900 dark:text-white"><RunnerName entry={entry} namesVisible={namesVisible} /></span>
              <span className="text-[13px] tabular-nums text-gray-600 dark:text-gray-400">{entry.bib ?? ""}</span>
              <span className="flex items-center gap-2.5 text-[13px] text-gray-800 dark:text-gray-200">
                <CollegeFlag collegeId={entry.collegeId} small />{collegeName(entry.collegeId)}
              </span>
              {entry.place === null ? (
                <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">Did not finish</span>
              ) : scoringPlaces.has(entry.place) ? (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-green-700 dark:text-green-400"><span className={countsDot} />Counts</span>
              ) : (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-400"><span className={notCountedDot} />Not counted</span>
              )}
            </div>
          ))}
          {matching.length === 0 && <p className={`${rowLine} px-6 py-6 text-sm text-gray-600 dark:text-gray-400`}>No runners match.</p>}
          <div className={`${rowLine} flex flex-wrap justify-between items-center gap-3 px-6 py-3`}>
            <span className="text-xs text-gray-600 dark:text-gray-400">
              {shown.length < matching.length ? `Showing 1–${shown.length} of ${matching.length}` : `${matching.length} of ${race.entries.length} runners`}
            </span>
            {!filtering && matching.length > FIRST_ROWS && (
              <button type="button" onClick={() => setShowAll(!showAll)}
                className="min-h-[44px] px-5 rounded-full border text-xs font-semibold border-blue-500/60 bg-blue-600/90 text-white">
                {showAll ? "Show fewer" : `Show all ${matching.length}`}
              </button>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Legend" className="flex flex-wrap gap-x-7 gap-y-2 text-xs text-gray-800 dark:text-gray-300">
        <span className="inline-flex items-center gap-2"><span className={countsDot} />Counts: one of the college&apos;s top {scorers} finishers</span>
        <span className="inline-flex items-center gap-2"><span className={notCountedDot} />Finished, but not counted ({scorers + 1}th runner and later)</span>
      </section>
    </>
  );
}
