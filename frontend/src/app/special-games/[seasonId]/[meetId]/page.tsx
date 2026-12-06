"use client";
// One meet (a special game scored by finishing place): its races' team
// standings and runners, read from GET /api/seasons/{s}/meets/{id}. The team
// scores are worked out here from the entries (lib/meets.ts), as on the
// server. Runners' names come only for viewers who may see them.
// The tab and the race shown are in the address (?tab=standings&race=1-mile-women),
// so a view can be linked to.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import LoadingScreen from "@/components/layout/LoadingScreen";
import PageHeading from "@/components/layout/PageHeading";
import CollegeResults from "@/components/specialGames/CollegeResults";
import IndividualResults from "@/components/specialGames/IndividualResults";
import MeetOverview from "@/components/specialGames/MeetOverview";
import TeamStandings from "@/components/specialGames/TeamStandings";
import { card, formatDay, label, Pill } from "@/components/specialGames/ui";
import { useSession } from "@/context/SessionContext";
import { signInUrl } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/core";
import { fetchMeet, type MeetDetail } from "@/lib/api/meets";
import { DIVISION_LABELS, raceLabel, scoreRace } from "@/lib/meets";

const TABS = [
  { id: "overview", text: "Overview" },
  { id: "standings", text: "Team standings" },
  { id: "runners", text: "Individual results" },
  { id: "college", text: "By college" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function MeetPage() {
  const { seasonId, meetId } = useParams<{ seasonId: string; meetId: string }>();
  const pathname = usePathname() || "/";
  const { viewer, loading: sessionLoading } = useSession();
  const [meet, setMeet] = useState<MeetDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const tab: Tab = TABS.find((t) => t.id === searchParams.get("tab"))?.id ?? "overview";
  const raceId = searchParams.get("race");
  const tabsRef = useRef<HTMLElement>(null);

  // Read again when the viewer signs in or out: the names depend on who asks.
  const viewerId = viewer?.userId ?? null;
  useEffect(() => {
    if (sessionLoading) return;
    let live = true;
    fetchMeet(seasonId, meetId).then(
      (loaded) => live && setMeet(loaded),
      (err) => live && setError(err instanceof ApiError ? err.message : "Could not load this special game.")
    );
    return () => {
      live = false;
    };
  }, [seasonId, meetId, sessionLoading, viewerId]);

  const race = meet?.races.find((r) => r.id === raceId) ?? meet?.races[0];
  const standings = useMemo(() => (meet && race ? scoreRace(race, meet.scorers) : null), [meet, race]);

  // On a phone the tabs are one row that scrolls sideways: bring the chosen one into view.
  const loaded = meet !== null;
  useEffect(() => {
    const bar = tabsRef.current;
    const chosen = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar && chosen) bar.scrollLeft = chosen.offsetLeft - (bar.clientWidth - chosen.offsetWidth) / 2;
  }, [tab, loaded]);

  if (error) {
    return (
      <div className="min-h-screen">
        <PageHeading heading="Special Games" />
        <p className="pt-32 text-center text-gray-700 dark:text-gray-300">
          {error} <Link href="/special-games" className="font-semibold text-blue-700 dark:text-blue-300 hover:underline">All Special Games</Link>
        </p>
      </div>
    );
  }
  if (!meet || !race || !standings) return <LoadingScreen />;

  const distances = [...new Set(meet.races.map((r) => r.distance))];
  const sameDistance = meet.races.filter((r) => r.distance === race.distance);
  /**
   * Shows a tab and/or a race by writing it to the address, in place (Back
   * leaves the meet). The first tab and the first race are the address
   * without a parameter.
   */
  const show = (next: { tab?: Tab; raceId?: string }) => {
    const params = new URLSearchParams(searchParams);
    const set = (key: string, value: string, standard: string) => (value === standard ? params.delete(key) : params.set(key, value));
    set("tab", next.tab ?? tab, "overview");
    set("race", next.raceId ?? race.id, meet.races[0].id);
    const query = params.toString();
    // Next's router follows the history API: useSearchParams gives the new values without a request.
    window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
  };
  const setTab = (id: Tab) => show({ tab: id });
  const setRaceId = (id: string) => show({ raceId: id });
  /** The chosen division's race at `distance`, else that distance's first. */
  const pickDistance = (distance: string) => {
    const options = meet.races.filter((r) => r.distance === distance);
    setRaceId((options.find((r) => r.division === race.division) ?? options[0]).id);
  };
  const showStandings = (id: string) => show({ tab: "standings", raceId: id });

  return (
    <div className="min-h-screen">
      <PageHeading heading="Special Games" />
      <main className="mt-20 md:mt-16 px-3 sm:px-6 w-full max-w-5xl mx-auto pb-14 flex flex-col gap-5">
        <nav aria-label="Breadcrumb" className="text-[13px] text-gray-600 dark:text-gray-400">
          <Link href="/special-games" className="hover:underline">Special Games</Link> /{" "}
          <span className="font-semibold text-gray-900 dark:text-white">{meet.name}</span>
        </nav>

        <section className={`${card} px-6 py-5 flex flex-wrap justify-between items-center gap-4`}>
          <div className="flex flex-col gap-1.5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-700 dark:text-blue-300">Special Games · {meet.seasonId}</p>
            <h2 className="text-[28px] leading-tight font-extrabold text-gray-900 dark:text-white">{meet.name}</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {[meet.date && formatDay(meet.date), meet.location, `${meet.races.length} ${meet.races.length === 1 ? "race" : "races"}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <span className="inline-flex items-center bg-yellow-100 dark:bg-yellow-600/30 border border-yellow-300 dark:border-yellow-400/30 text-yellow-700 dark:text-yellow-200 text-xs font-bold px-3.5 py-1.5 rounded-full">
            Final results
          </span>
        </section>

        <nav
          ref={tabsRef}
          aria-label="Event sections"
          className="relative flex gap-x-6 overflow-x-auto invisible-scrollbar [scrollbar-width:none] border-b border-blue-200 dark:border-blue-400/20"
        >
          {TABS.map(({ id, text }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
              className={`shrink-0 whitespace-nowrap py-3 text-sm border-b-[3px] ${
                tab === id
                  ? "font-bold text-gray-900 dark:text-white border-blue-500"
                  : "font-medium text-gray-600 dark:text-gray-400 border-transparent hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              {text}
            </button>
          ))}
        </nav>

        {!meet.namesVisible && (
          <p className="text-[13px] text-gray-700 dark:text-gray-300">
            Runners are listed by bib number.{" "}
            {viewer ? (
              "Names are shown to this season's players of the colleges that ran."
            ) : (
              <>
                <Link href={signInUrl(pathname)} prefetch={false} className="font-semibold text-blue-700 dark:text-blue-300 hover:underline">Sign in</Link> to see names.
              </>
            )}
          </p>
        )}

        {tab !== "college" && (
          <section aria-label="Choose results" className={`${card} px-6 py-2.5 flex flex-wrap items-center gap-x-7 gap-y-2`}>
            <div className="flex items-center gap-2.5">
              <span className={label}>Race</span>
              <div className="flex gap-1.5">
                {distances.map((distance) => (
                  <Pill key={distance} active={distance === race.distance} onClick={() => pickDistance(distance)}>{distance}</Pill>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className={label}>Division</span>
              <div className="flex gap-1.5">
                {sameDistance.map((r) => (
                  <Pill key={r.id} active={r.id === race.id} onClick={() => setRaceId(r.id)}>{DIVISION_LABELS[r.division]}</Pill>
                ))}
              </div>
            </div>
            <span className="text-xs text-gray-600 dark:text-gray-400">
              Top {meet.scorers} finishers per college score · lowest total wins
            </span>
          </section>
        )}

        {tab === "overview" && (
          <MeetOverview race={race} raceName={raceLabel(race)} standings={standings} scorers={meet.scorers} namesVisible={meet.namesVisible}
            onShowStandings={() => setTab("standings")} onShowRunners={() => setTab("runners")} />
        )}
        {tab === "standings" && <TeamStandings key={race.id} standings={standings} namesVisible={meet.namesVisible} />}
        {tab === "runners" && <IndividualResults key={race.id} race={race} standings={standings} scorers={meet.scorers} namesVisible={meet.namesVisible} />}
        {tab === "college" && <CollegeResults meet={meet} ownCollegeId={viewer?.collegeId ?? null} onShowStandings={showStandings} />}
      </main>
    </div>
  );
}
