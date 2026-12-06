"use client";
// "How did your college do?": one college's rank, score and runners in
// every race of the meet, across the page's width.
import { useMemo, useState } from "react";
import { COLLEGES } from "@/lib/colleges";
import { getPlace } from "@/lib/format";
import { DIVISION_LABELS, meetCollegeIds, scoreRace } from "@/lib/meets";
import type { MeetDetail } from "@/lib/api/meets";
import { card, label, rowLine, RunnerName, ScoreTag } from "./ui";

const MEDAL_BOX: Record<number, string> = {
  1: "border-yellow-300 dark:border-yellow-400/30 from-yellow-100 to-amber-50 dark:from-yellow-600/30 dark:to-amber-500/10",
  2: "border-gray-300 dark:border-gray-400/30 from-gray-100 to-slate-50 dark:from-gray-500/30 dark:to-slate-500/10",
  3: "border-orange-300 dark:border-orange-400/30 from-orange-100 to-amber-50 dark:from-orange-700/30 dark:to-amber-700/10",
};

interface Props {
  meet: MeetDetail;
  /** The viewer's college, shown first when it ran. */
  ownCollegeId: string | null;
  onShowStandings: (raceId: string) => void;
}

export default function CollegeResults({ meet, ownCollegeId, onShowStandings }: Props) {
  const ran = useMemo(() => new Set(meetCollegeIds(meet)), [meet]);
  const colleges = COLLEGES.filter((c) => ran.has(c.id));
  const [picked, setPicked] = useState<string | null>(null);
  const collegeId = picked ?? (ownCollegeId && ran.has(ownCollegeId) ? ownCollegeId : colleges[0]?.id) ?? "";
  const results = useMemo(() => meet.races.map((race) => ({ race, standings: scoreRace(race, meet.scorers) })), [meet]);

  return (
    <div className="flex flex-col gap-5 w-full">
      <section className={`${card} px-6 py-4 flex flex-wrap justify-between items-end gap-4`}>
        <h3 className="text-2xl font-extrabold text-gray-900 dark:text-white">How did your college do?</h3>
        <div className="flex flex-col gap-1.5 w-full sm:w-80">
          <label htmlFor="college-pick" className={label}>Residential college</label>
          <select
            id="college-pick"
            value={collegeId}
            onChange={(e) => setPicked(e.target.value)}
            className="text-[15px] font-semibold px-3.5 py-3 min-h-[48px] rounded-full border border-blue-500/60 bg-blue-600/90 text-white"
          >
            {colleges.map((c) => (
              <option key={c.id} value={c.id} className="text-black">{c.name} ({c.id})</option>
            ))}
          </select>
        </div>
      </section>

      {/* One card per race, two across on a wide screen (a distance per row). */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
      {results.map(({ race, standings }) => {
        const team = standings.teams.find((t) => t.collegeId === collegeId);
        const heading = `${race.distance} · ${DIVISION_LABELS[race.division]}`;
        if (!team) {
          return (
            <section key={race.id} aria-label={`${heading} result`} className="rounded-2xl border-2 border-dashed border-blue-700/40 dark:border-blue-400/30 p-[18px] flex flex-col gap-1.5">
              <h4 className={label}>{heading}</h4>
              <p className="text-[13px] text-gray-800 dark:text-gray-300">No finishers in this race.</p>
            </section>
          );
        }
        return (
          <section key={race.id} aria-label={`${heading} result`} className={`${card} px-[18px] pt-[18px] pb-3.5 flex flex-col gap-3`}>
            <div className="flex justify-between items-start gap-3">
              <div className="flex flex-col gap-1">
                <h4 className={label}>{heading}</h4>
                <span className="text-[40px] font-extrabold leading-none text-gray-900 dark:text-white">{getPlace(team.rank)}</span>
                <span className="text-xs text-gray-600 dark:text-gray-400">of {standings.teams.length} scoring colleges</span>
              </div>
              <div className={`text-right px-3.5 py-2.5 rounded-xl border bg-gradient-to-br ${MEDAL_BOX[team.rank] ?? "border-blue-200 dark:border-white/10 from-white/60 to-white/30 dark:from-white/5 dark:to-white/0"}`}>
                <span className="block text-2xl font-extrabold leading-tight text-gray-900 dark:text-white">{team.points} pts</span>
                {team.missing > 0 && (
                  <span className="block text-[11px] font-semibold text-orange-700 dark:text-orange-300">
                    incl. {team.missing} × {standings.penaltyPlace} penalty
                  </span>
                )}
              </div>
            </div>
            <div className={`flex flex-col ${rowLine}`}>
              {team.runners.map((runner) => (
                <div key={runner.place} className="flex items-center gap-3 py-2.5 border-b border-blue-200/60 dark:border-blue-400/10 text-sm">
                  <span className="w-7 font-bold tabular-nums text-gray-900 dark:text-white">{runner.place}</span>
                  <span className="flex-1 min-w-0 font-semibold text-gray-800 dark:text-gray-200"><RunnerName entry={runner} namesVisible={meet.namesVisible} /></span>
                  <ScoreTag scores={runner.scores} />
                </div>
              ))}
            </div>
            <button type="button" onClick={() => onShowStandings(race.id)}
              className="text-[13px] font-semibold text-blue-700 dark:text-blue-300 hover:underline min-h-[44px] text-left">
              See {DIVISION_LABELS[race.division].toLowerCase()} {race.distance} standings →
            </button>
          </section>
        );
      })}
      </div>
    </div>
  );
}
