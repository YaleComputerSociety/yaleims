"use client";
// A race's team standings: one row per college, opened to show who scored,
// who finished without counting, and any last-place penalties.
import { useState } from "react";
import { COLLEGES, collegeName } from "@/lib/colleges";
import { getPlace } from "@/lib/format";
import type { RaceStandings, TeamScore } from "@/lib/meets";
import { card, CollegeFlag, label, rowLine, RunnerName, ScoreTag, scoringPlaces } from "./ui";

const grid = "grid grid-cols-[48px_minmax(0,1.4fr)_80px_110px_minmax(0,1.2fr)_40px] gap-3 items-center px-6 py-3";

const RANK_BADGE: Record<number, string> = {
  1: "bg-yellow-100 dark:bg-yellow-600/30 border-yellow-300 dark:border-yellow-400/30 text-yellow-700 dark:text-yellow-200",
  2: "bg-gray-100 dark:bg-gray-500/30 border-gray-300 dark:border-gray-400/30 text-gray-800 dark:text-gray-200",
  3: "bg-orange-100 dark:bg-orange-700/30 border-orange-300 dark:border-orange-400/30 text-orange-700 dark:text-orange-200",
};
const plainBadge = "bg-gray-100 dark:bg-white/5 border-blue-200 dark:border-white/10 text-gray-600 dark:text-gray-300";

interface Props {
  standings: RaceStandings;
  namesVisible: boolean;
}

export default function TeamStandings({ standings, namesVisible }: Props) {
  const { teams, penaltyPlace, finisherCount } = standings;
  // The winner's scorers show from the start.
  const [open, setOpen] = useState<Set<string>>(() => new Set(teams.slice(0, 1).map((t) => t.collegeId)));
  const toggle = (collegeId: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(collegeId)) next.add(collegeId);
      return next;
    });
  const scored = new Set(teams.map((t) => t.collegeId));
  const absent = COLLEGES.filter((c) => !scored.has(c.id)).map((c) => c.name);
  const anyPenalty = teams.some((t) => t.missing > 0);

  return (
    <>
      <section aria-label="Team standings table" className={`${card} overflow-x-auto`}>
        <div className="min-w-[700px]">
          <div className={`${grid} ${label}`}>
            <span>Rank</span><span>College</span><span className="text-right">Points</span><span>Finishers</span><span>Scoring places</span><span />
          </div>
          {teams.map((team) => (
            <TeamRow key={team.collegeId} team={team} penaltyPlace={penaltyPlace} namesVisible={namesVisible}
              open={open.has(team.collegeId)} onToggle={() => toggle(team.collegeId)} />
          ))}
          {absent.length > 0 && (
            <div className={`${rowLine} px-6 py-3.5 text-xs text-gray-600 dark:text-gray-400`}>Not scored (no finishers): {absent.join(" · ")}</div>
          )}
        </div>
      </section>
      {anyPenalty && (
        <p className="text-xs text-gray-800 dark:text-gray-300">
          <strong className="text-gray-900 dark:text-white">+{penaltyPlace}</strong> = a missing scorer counts as last place ({finisherCount} finishers + 1)
        </p>
      )}
    </>
  );
}

function TeamRow({ team, penaltyPlace, namesVisible, open, onToggle }: {
  team: TeamScore; penaltyPlace: number; namesVisible: boolean; open: boolean; onToggle: () => void;
}) {
  const name = collegeName(team.collegeId);
  const places = scoringPlaces(team, penaltyPlace);
  return (
    <div className={`${rowLine} ${open ? "bg-blue-100/50 dark:bg-blue-900/20" : ""}`}>
      <div className={grid}>
        <span className={`w-[30px] h-[30px] rounded-full border font-bold text-[13px] inline-flex items-center justify-center ${RANK_BADGE[team.rank] ?? plainBadge}`}>
          {team.rank}
        </span>
        <span className="flex items-center gap-3 font-bold text-sm text-gray-900 dark:text-white"><CollegeFlag collegeId={team.collegeId} />{name}</span>
        <span className="text-right text-xl font-extrabold text-gray-900 dark:text-white">{team.points}</span>
        <span className="text-[13px] text-gray-600 dark:text-gray-400">{team.runners.length} finished</span>
        <span className="text-[13px] tabular-nums text-gray-800 dark:text-gray-200">{places.join(" · ")}</span>
        <button type="button" onClick={onToggle} aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} scorers for ${name}`}
          className={`w-10 h-10 text-base ${open ? "text-blue-700 dark:text-blue-300" : "text-gray-600 dark:text-gray-400"}`}>
          {open ? "▴" : "▾"}
        </button>
      </div>
      {open && (
        <div className="pt-1 pr-6 pb-[18px] pl-[84px] flex flex-col">
          {team.runners.map((runner) => (
            <div key={runner.place} className="flex items-center gap-3.5 py-2 border-t border-dashed border-blue-300 dark:border-blue-400/30 text-[13px]">
              <span className="w-7 font-bold tabular-nums text-gray-900 dark:text-white">{runner.place}</span>
              <span className="flex-1 min-w-0 font-semibold text-gray-800 dark:text-gray-200"><RunnerName entry={runner} namesVisible={namesVisible} /></span>
              <span className="w-[70px] text-gray-600 dark:text-gray-400">{runner.bib === null ? "" : `Bib ${runner.bib}`}</span>
              <span className="w-[130px] text-right"><ScoreTag scores={runner.scores} /></span>
            </div>
          ))}
          {Array.from({ length: team.missing }, (_, i) => (
            <div key={`missing-${i}`} className="flex items-center gap-3.5 py-2 border-t border-dashed border-blue-300 dark:border-blue-400/30 text-[13px]">
              <span className="w-7 font-bold tabular-nums text-gray-900 dark:text-white">{penaltyPlace}</span>
              <span className="flex-1 min-w-0 font-semibold text-gray-800 dark:text-gray-200">No {getPlace(team.runners.length + i + 1)} finisher</span>
              <span className="w-[130px] text-right text-xs font-bold text-orange-700 dark:text-orange-300">Last-place penalty</span>
            </div>
          ))}
          <div className="flex justify-between pt-3 border-t-2 border-blue-300 dark:border-blue-400/40 font-bold text-[13px] text-gray-900 dark:text-white">
            <span>Team score ({places.map((p) => p.replace("+", "")).join(" + ")})</span>
            <span>{team.points}</span>
          </div>
        </div>
      )}
    </div>
  );
}
