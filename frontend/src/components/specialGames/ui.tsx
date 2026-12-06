// What the Special Games pages share: the glass card, pill toggles, a
// college's flag and how a runner and a team's scoring places read.
import type { ReactNode } from "react";
import Image from "next/image";
import { collegeName } from "@/lib/colleges";
import { getCollegeFlag } from "@/lib/images";
import type { RaceEntry } from "@/types/firestore";
import type { TeamScore } from "@/lib/meets";

export const card =
  "rounded-2xl bg-white/70 dark:bg-slate-900/80 backdrop-blur-md border border-blue-200/60 dark:border-blue-400/10 shadow-lg shadow-blue-100/50 dark:shadow-blue-500/5";
export const label = "text-[11px] font-semibold uppercase tracking-widest text-gray-600 dark:text-gray-400";
export const rowLine = "border-t border-blue-200/60 dark:border-blue-400/10";

/** An Eastern day ("2026-10-28") as "October 28, 2026". */
export const formatDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

/** A toggle in a group of choices (race, division, college). */
export function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-[44px] min-w-[44px] px-4 rounded-full border text-xs font-semibold transition-colors ${
        active
          ? "bg-blue-600/90 text-white border-blue-500/60 shadow-lg shadow-blue-500/20"
          : "bg-white/70 dark:bg-white/5 text-gray-800 dark:text-gray-200 border-blue-200 dark:border-white/10 hover:bg-blue-50 dark:hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * A college's flag beside its name in a row (decorative: the name says which
 * college). A college without a flag shows its abbreviation in a square.
 */
export function CollegeFlag({ collegeId, small = false }: { collegeId: string; small?: boolean }) {
  const name = collegeName(collegeId);
  const box = small ? "w-[26px] h-8" : "w-[30px] h-9";
  if (!name) {
    return (
      <span className={`${box} shrink-0 rounded-lg bg-blue-100 dark:bg-blue-900/50 border border-blue-200 dark:border-blue-400/20 text-blue-700 dark:text-blue-200 text-[11px] font-bold inline-flex items-center justify-center`}>
        {collegeId}
      </span>
    );
  }
  return <Image src={getCollegeFlag(name)} alt="" width={30} height={36} className={`${box} shrink-0 object-contain drop-shadow-sm dark:drop-shadow-[0_0_1px_rgba(255,255,255,0.7)]`} unoptimized />;
}

/** The runner's name; without one, a note (for those who see names) or their bib. */
export function RunnerName({ entry, namesVisible }: { entry: Pick<RaceEntry, "name" | "bib">; namesVisible: boolean }) {
  if (entry.name) return <>{entry.name}</>;
  if (namesVisible) return <span className="italic font-normal text-gray-500 dark:text-gray-400">Name not entered</span>;
  return <>{entry.bib === null ? "Runner" : `Bib ${entry.bib}`}</>;
}

/** The places a team's score adds up: its scorers', then "+45" for each one missing. */
export function scoringPlaces(team: TeamScore, penaltyPlace: number): string[] {
  return [
    ...team.runners.filter((r) => r.scores).map((r) => String(r.place)),
    ...Array.from({ length: team.missing }, () => `+${penaltyPlace}`),
  ];
}

/** "Scores" in green, "Not counted" in grey. */
export function ScoreTag({ scores }: { scores: boolean }) {
  return scores ? (
    <span className="text-xs font-bold text-green-700 dark:text-green-400">Scores</span>
  ) : (
    <span className="text-xs font-bold text-gray-600 dark:text-gray-400">Not counted</span>
  );
}
