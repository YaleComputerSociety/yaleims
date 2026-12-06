"use client";
// A race at a glance: the team podium, the rest of the field, the first
// three runners and how the scoring works.
import Image from "next/image";
import { COLLEGES, collegeName } from "@/lib/colleges";
import { getPlace } from "@/lib/format";
import { getCollegeFlag } from "@/lib/images";
import { finishersOf, type RaceStandings } from "@/lib/meets";
import type { MeetRace } from "@/types/firestore";
import { card, CollegeFlag, label, rowLine, RunnerName, scoringPlaces } from "./ui";

const MEDALS: Record<number, { box: string; text: string }> = {
  1: { box: "border-yellow-300 dark:border-yellow-400/30 from-yellow-100 to-amber-50 dark:from-yellow-600/30 dark:to-amber-500/10", text: "text-yellow-700 dark:text-yellow-300" },
  2: { box: "border-gray-300 dark:border-gray-400/30 from-gray-100 to-slate-50 dark:from-gray-500/30 dark:to-slate-500/10", text: "text-gray-600 dark:text-gray-300" },
  3: { box: "border-orange-300 dark:border-orange-400/30 from-orange-100 to-amber-50 dark:from-orange-700/30 dark:to-amber-700/10", text: "text-orange-700 dark:text-orange-300" },
};

interface Props {
  race: MeetRace;
  raceName: string;
  standings: RaceStandings;
  scorers: number;
  namesVisible: boolean;
  onShowStandings: () => void;
  onShowRunners: () => void;
}

const linkButton = "text-[13px] font-semibold text-blue-700 dark:text-blue-300 hover:underline min-h-[44px] text-left";

export default function MeetOverview({ race, raceName, standings, scorers, namesVisible, onShowStandings, onShowRunners }: Props) {
  const { teams, penaltyPlace, finisherCount } = standings;
  const ranked = teams.filter((t) => t.rank <= 3);
  // First place stands in the middle, as on a podium: 2nd, 1st, 3rd.
  const podium = ranked.length >= 3 ? [ranked[1], ranked[0], ...ranked.slice(2)] : ranked;
  const field = teams.slice(ranked.length);
  const scored = new Set(teams.map((t) => t.collegeId));
  const absent = COLLEGES.filter((c) => !scored.has(c.id)).map((c) => c.name);

  return (
    <div className="flex flex-wrap gap-5 items-start">
      <div className="flex-[999_1_520px] min-w-0 flex flex-col gap-5">
        <section aria-label="Team podium" className={`${card} px-4 sm:px-6 pt-4 pb-6 flex flex-col gap-4`}>
          <div className="flex flex-wrap justify-between items-baseline gap-1.5">
            <h3 className={label}>{raceName} · Team podium</h3>
            <span className="text-[11px] text-gray-600 dark:text-gray-400">Lowest score wins</span>
          </div>
          {/* The cards share a floor; the winner's stands a step above the others. */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(90px,1fr))] gap-3">
            {podium.map((team) => {
              const first = team.rank === 1;
              return (
                <div
                  key={team.collegeId}
                  className={`rounded-xl border bg-gradient-to-br ${MEDALS[team.rank].box} px-3 flex flex-col items-center justify-center gap-1.5 text-center ${
                    first ? "py-6 shadow-lg shadow-yellow-200/70 dark:shadow-yellow-500/10" : "py-4 mt-7 sm:mt-10"
                  }`}
                >
                  <Image
                    src={getCollegeFlag(collegeName(team.collegeId) ?? "")}
                    alt={`${collegeName(team.collegeId)} flag`}
                    width={64}
                    height={78}
                    className={`${first ? "h-[84px] sm:h-24" : "h-[72px]"} w-auto object-contain`}
                    unoptimized
                  />
                  <span className={`mt-1 font-bold tracking-widest uppercase ${first ? "text-xs" : "text-[11px]"} ${MEDALS[team.rank].text}`}>{getPlace(team.rank)}</span>
                  <span className={`${first ? "text-2xl sm:text-[32px]" : "text-2xl"} font-extrabold leading-tight text-gray-900 dark:text-white`}>{team.points} pts</span>
                  <span className={`${first ? "text-sm sm:text-[15px] font-bold" : "text-[13px] font-semibold"} text-gray-800 dark:text-gray-200`}>{collegeName(team.collegeId)}</span>
                  <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Scorers: {scoringPlaces(team, penaltyPlace).join(" · ")}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-label="Rest of the field" className={`${card} px-6 pt-2 pb-4`}>
          <div className="flex flex-wrap justify-between items-baseline gap-2 pt-3.5 pb-2">
            <h3 className={label}>Rest of the field</h3>
            <button type="button" onClick={onShowStandings} className={linkButton}>Full standings and scorers →</button>
          </div>
          {field.map((team) => (
            <div key={team.collegeId} className={`flex items-center gap-3.5 py-2.5 ${rowLine}`}>
              <span className="w-6 font-bold tabular-nums text-gray-600 dark:text-gray-400">{team.rank}</span>
              <CollegeFlag collegeId={team.collegeId} />
              {/* On a phone the finisher count sits under the name; beside it from sm up. */}
              <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-3.5">
                <span className="sm:flex-1 min-w-0 font-semibold text-sm text-gray-900 dark:text-white">{collegeName(team.collegeId)}</span>
                <span className="text-xs text-gray-600 dark:text-gray-400 sm:text-right">
                  {team.runners.length} {team.runners.length === 1 ? "finisher" : "finishers"}
                  {team.missing > 0 && ` + ${team.missing} ${team.missing === 1 ? "penalty" : "penalties"}`}
                </span>
              </div>
              <span className="w-[52px] text-right font-extrabold tabular-nums text-gray-900 dark:text-white">{team.points}</span>
            </div>
          ))}
          {absent.length > 0 && <p className="mt-3 text-xs text-gray-600 dark:text-gray-400">No finishers: {absent.join(", ")}</p>}
        </section>
      </div>

      <aside className="flex-[1_1_250px] min-w-0 flex flex-col gap-5">
        <section aria-label="Top individual finishers" className={`${card} px-5 py-4 flex flex-col`}>
          <h3 className={`${label} mb-2`}>Top finishers</h3>
          {finishersOf(race).slice(0, 3).map((runner) => (
            <div key={runner.place} className={`flex items-center gap-3 py-2.5 ${rowLine}`}>
              <span className="w-5 font-bold text-gray-600 dark:text-gray-400">{runner.place}</span>
              <span className="flex-1 min-w-0 font-semibold text-sm text-gray-900 dark:text-white">
                <RunnerName entry={runner} namesVisible={namesVisible} />
              </span>
              <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-200 bg-blue-100 dark:bg-blue-900/50 border border-blue-200 dark:border-blue-400/20 px-2.5 py-0.5 rounded-full">
                {runner.collegeId}
              </span>
            </div>
          ))}
          <button type="button" onClick={onShowRunners} className={`${linkButton} mt-2`}>All {finisherCount} finishers →</button>
        </section>

        <section aria-label="How scoring works" className="rounded-2xl bg-blue-100/70 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-400/20 px-5 py-4 flex flex-col gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-widest text-blue-700 dark:text-blue-300">How scoring works</h3>
          <p className="text-[13px] leading-relaxed text-gray-800 dark:text-gray-200">
            Each college&apos;s top {scorers} finishers score their finishing place. Lowest total wins.
          </p>
          <p className="text-[13px] leading-relaxed text-gray-800 dark:text-gray-200">
            Fewer than {scorers} finishers? Each missing runner counts as last place ({penaltyPlace} in this race).
          </p>
        </section>
      </aside>
    </div>
  );
}
