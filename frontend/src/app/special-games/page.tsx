"use client";
// Special Games: a season's one-off events, each a card. Meets (scored by
// finishing place, e.g. cross country) open their results page; tournaments
// open their bracket (/tournaments).
import { useEffect, useState } from "react";
import Link from "next/link";
import LoadingScreen from "@/components/layout/LoadingScreen";
import PageHeading from "@/components/layout/PageHeading";
import GlassDropdown from "@/components/ui/GlassDropdown";
import { card, formatDay, label } from "@/components/specialGames/ui";
import { useSeason } from "@/context/SeasonContext";
import { fetchBrackets, type Bracket } from "@/lib/api/brackets";
import { fetchMeets, type MeetSummary } from "@/lib/api/meets";
import { collegeName } from "@/lib/colleges";
import { DIVISION_LABELS, meetPagePath } from "@/lib/meets";

interface Loaded {
  season: string;
  meets: MeetSummary[];
  tournaments: Bracket[];
  error: boolean;
}

const eventCard = "flex-[1_1_260px] min-w-0 max-w-md rounded-xl border border-blue-200 dark:border-white/10 bg-white/70 dark:bg-white/5 p-5 flex flex-col gap-3";
const eventLink = "text-sm font-bold text-blue-700 dark:text-blue-300 hover:underline min-h-[44px] flex items-center mt-auto";
const headline = "flex flex-col gap-1 py-3 border-y border-blue-200/60 dark:border-blue-400/10 text-[13px] text-gray-800 dark:text-gray-200";

export default function SpecialGamesPage() {
  const { currentSeason, pastSeasonIds, seasonLoading } = useSeason();
  const [pickedSeason, setSeason] = useState<string | null>(null);
  const season = pickedSeason ?? currentSeason?.id ?? "";
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!season) return;
    let live = true;
    Promise.all([fetchMeets(season), fetchBrackets(season, { kind: "tournament" })]).then(
      ([meets, tournaments]) => live && setLoaded({ season, meets: meets.items, tournaments: tournaments.items, error: false }),
      (err) => {
        console.error(`Failed to load the special games of ${season}:`, err);
        if (live) setLoaded({ season, meets: [], tournaments: [], error: true });
      }
    );
    return () => {
      live = false;
    };
  }, [season]);

  if (seasonLoading || (season && loaded?.season !== season)) return <LoadingScreen />;
  const { meets = [], tournaments = [], error = !season } = loaded ?? {};

  return (
    <div className="min-h-screen">
      <PageHeading heading="Special Games" />
      <main className="mt-20 md:mt-16 px-3 sm:px-6 w-full max-w-5xl mx-auto pb-14">
        <section className={`${card} p-7 flex flex-col gap-6`}>
          <div className="flex flex-wrap justify-between items-start gap-4">
            <div className="flex flex-col gap-2 max-w-[620px]">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Special Games</h2>
              <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                One-off events that run alongside the regular season. Each has its own results page.
              </p>
            </div>
            <div className="relative z-30 flex items-center gap-3">
              <span className={label}>Year</span>
              <GlassDropdown
                placeholder={currentSeason?.id ?? ""}
                value={season}
                options={[
                  { value: currentSeason?.id ?? "", label: `${currentSeason?.id ?? ""} (Current)` },
                  ...pastSeasonIds.filter((id) => id !== currentSeason?.id).map((id) => ({ value: id, label: id })),
                ]}
                onChange={setSeason}
                allowReset={false}
              />
            </div>
          </div>

          {error ? (
            <p className="text-sm text-red-700 dark:text-red-400">Could not load the special games. Reload to try again.</p>
          ) : meets.length + tournaments.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-gray-400">No special games in {season} yet.</p>
          ) : (
            <div className="flex flex-wrap gap-4">
              {meets.map((meet) => (
                <MeetCard key={meet.id} meet={meet} />
              ))}
              {tournaments.map((tournament) => (
                <TournamentCard key={tournament.id} tournament={tournament} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function MeetCard({ meet }: { meet: MeetSummary }) {
  const distances = [...new Set(meet.races.map((race) => race.distance))];
  return (
    <article className={eventCard}>
      <span className="self-start text-[11px] font-bold px-3 py-1 rounded-full border text-yellow-700 dark:text-yellow-200 bg-yellow-100 dark:bg-yellow-600/30 border-yellow-300 dark:border-yellow-400/30">
        Final results
      </span>
      <h3 className="text-xl font-extrabold text-gray-900 dark:text-white">{meet.name}</h3>
      <p className="text-[13px] text-gray-600 dark:text-gray-400">
        {[meet.date && formatDay(meet.date), `${meet.races.length} ${meet.races.length === 1 ? "race" : "races"}`].filter(Boolean).join(" · ")}
      </p>
      {distances.map((distance) => (
        <div key={distance} className={headline}>
          <span className={label}>{distance} winners</span>
          {meet.races.filter((race) => race.distance === distance).map((race) => (
            <span key={race.id}>
              <strong className="text-gray-900 dark:text-white">{DIVISION_LABELS[race.division]}:</strong>{" "}
              {race.podium.filter((team) => team.rank === 1).map((team) => collegeName(team.collegeId)).join(", ") || "No finishers"}
            </span>
          ))}
        </div>
      ))}
      <Link href={meetPagePath(meet.seasonId, meet.id)} className={eventLink}>
        View results →
      </Link>
    </article>
  );
}

function TournamentCard({ tournament }: { tournament: Bracket }) {
  const champion = collegeName(tournament.placements?.first);
  return (
    <article className={eventCard}>
      <span className="self-start text-[11px] font-bold px-3 py-1 rounded-full border text-blue-700 dark:text-blue-200 bg-blue-100 dark:bg-blue-900/50 border-blue-200 dark:border-blue-400/20">
        {champion ? "Final results" : "Tournament"}
      </span>
      <h3 className="text-xl font-extrabold text-gray-900 dark:text-white">{tournament.name}</h3>
      <p className="text-[13px] text-gray-600 dark:text-gray-400">
        {[tournament.date && formatDay(tournament.date), "Bracket"].filter(Boolean).join(" · ")}
      </p>
      <div className={headline}>
        <span className={label}>Champion</span>
        <span>{champion ?? "Not decided yet"}</span>
      </div>
      <Link href="/tournaments" className={eventLink}>View bracket →</Link>
    </article>
  );
}
