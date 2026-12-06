"use client";
// Hub → Special Games: saves a meet's results (cross country) from the
// results tabs of its Google Sheet, downloaded as CSV. The files are read
// and checked in the browser (lib/csv/meet.ts) and previewed with the team
// scores they give; nothing is saved while a problem is listed. Saving over
// an existing meet replaces all of its results (a corrected sheet).
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import PageHeading from "@/components/layout/PageHeading";
import withRoleProtectedRoute from "@/components/hub/withRoleProtectedRoute";
import { useSeason } from "@/context/SeasonContext";
import { createMeet, deleteMeet, fetchMeets, replaceMeet, type MeetInput, type MeetSummary, type RaceInput } from "@/lib/api/meets";
import { collegeName } from "@/lib/colleges";
import { parseMeetCsv } from "@/lib/csv/meet";
import { DEFAULT_SCORERS, raceLabel, scoreRace } from "@/lib/meets";

const section = "max-w-4xl mx-3 sm:mx-auto rounded-xl border border-gray-200 dark:border-gray-700 bg-white/50 dark:bg-black/50 p-4 sm:p-6";
const input = "w-full p-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100";
const fieldLabel = "flex flex-col gap-1 text-sm font-medium text-gray-700 dark:text-gray-300";
/** The choice "a new special game" in the list of meets to save to. */
const NEW = "";

const SpecialGamesAdminPage = () => {
  const { currentSeason, seasonLoading } = useSeason();
  const season = currentSeason?.id ?? "";

  const [meets, setMeets] = useState<MeetSummary[] | null>(null);
  const [listError, setListError] = useState(false);
  const loadMeets = useCallback(() => {
    if (!season) return;
    fetchMeets(season).then(
      ({ items }) => {
        setMeets(items);
        setListError(false);
      },
      () => setListError(true)
    );
  }, [season]);
  useEffect(loadMeets, [loadMeets]);

  const [target, setTarget] = useState(NEW);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [location, setLocation] = useState("");
  const [scorers, setScorers] = useState(DEFAULT_SCORERS);
  const [files, setFiles] = useState<string[]>([]);
  const [parsed, setParsed] = useState<{ races: RaceInput[]; problems: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  /** Saving to an existing meet starts from its details. */
  const pickTarget = (id: string) => {
    setTarget(id);
    const meet = meets?.find((m) => m.id === id);
    if (!meet) return;
    setName(meet.name);
    setDate(meet.date ?? "");
    setLocation(meet.location ?? "");
  };

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = [...(e.target.files ?? [])];
    setFiles(picked.map((f) => f.name));
    setParsed(picked.length === 0 ? null : parseMeetCsv(await Promise.all(picked.map(async (f) => ({ name: f.name, text: await f.text() })))));
  };

  const preview = useMemo(
    () => (parsed?.races ?? []).map((race) => ({ race, standings: scoreRace(race, scorers) })),
    [parsed, scorers]
  );
  const ready = !!parsed && parsed.races.length > 0 && parsed.problems.length === 0 && name.trim() !== "" && scorers >= 1;

  const save = async () => {
    if (!ready || !parsed) return;
    const existing = meets?.find((m) => m.id === target);
    if (existing && !window.confirm(`Replace every result of '${existing.name}' with this upload?`)) return;
    const meet: MeetInput = { name: name.trim(), date: date || null, location: location.trim() || null, scorers, races: parsed.races };
    try {
      setBusy(true);
      if (existing) await replaceMeet(season, existing.id, meet);
      else await createMeet(season, meet);
      toast.success(existing ? `Replaced the results of '${meet.name}'` : `Saved '${meet.name}'`);
      setTarget(NEW);
      setName("");
      setDate("");
      setLocation("");
      setFiles([]);
      setParsed(null);
      if (fileInput.current) fileInput.current.value = "";
      loadMeets();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (meet: MeetSummary) => {
    if (!window.confirm(`Delete '${meet.name}' and all of its results?`)) return;
    try {
      setBusy(true);
      await deleteMeet(season, meet.id);
      toast.success(`Deleted '${meet.name}'`);
      if (target === meet.id) setTarget(NEW);
      loadMeets();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (seasonLoading) return null;

  return (
    <div className="min-h-screen pt-20 pb-12 flex flex-col gap-8">
      <PageHeading heading="Special Games" />

      <section className={`${section} w-full mt-8`}>
        <h2 className="text-lg font-semibold mb-3">Results in {season}</h2>
        {listError ? (
          <p className="text-sm text-red-700 dark:text-red-300">Could not load the special games. Reload to try again.</p>
        ) : !meets ? (
          <p className="text-sm text-gray-500">Loading…</p>
        ) : meets.length === 0 ? (
          <p className="text-sm text-gray-500">None yet.</p>
        ) : (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {meets.map((meet) => (
              <li key={meet.id} className="py-2 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link href={`/special-games/${encodeURIComponent(season)}/${encodeURIComponent(meet.id)}`} className="font-medium text-blue-700 dark:text-blue-300 hover:underline">
                    {meet.name}
                  </Link>
                  <p className="text-xs text-gray-500">
                    {meet.races.length} races · {meet.races.reduce((sum, race) => sum + race.finisherCount, 0)} finishers
                  </p>
                </div>
                <button type="button" disabled={busy} onClick={() => remove(meet)}
                  className="px-3 py-1.5 text-sm rounded border border-red-300 dark:border-red-500/40 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50">
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={`${section} w-full flex flex-col gap-4`}>
        <div>
          <h2 className="text-lg font-semibold mb-1">Upload results</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            In the results Google Sheet, open each results tab (5K Results, 1 Mile Results) and choose File → Download → CSV, then
            pick the files here. Runners need a place (or DNF), division, race distance and college; team scores are worked out
            from the places, so the sheet&apos;s own team table is ignored.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className={fieldLabel}>
            Save to
            <select className={input} value={target} onChange={(e) => pickTarget(e.target.value)}>
              <option value={NEW}>A new special game</option>
              {(meets ?? []).map((meet) => (
                <option key={meet.id} value={meet.id}>Replace: {meet.name}</option>
              ))}
            </select>
          </label>
          <label className={fieldLabel}>
            Name
            <input className={input} value={name} maxLength={100} placeholder="IM Cross Country 2026" onChange={(e) => setName(e.target.value)} />
          </label>
          <label className={fieldLabel}>
            Date
            <input className={input} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className={fieldLabel}>
            Location
            <input className={input} value={location} maxLength={200} onChange={(e) => setLocation(e.target.value)} />
          </label>
          <label className={fieldLabel}>
            Scorers per college
            <input className={input} type="number" min={1} max={10} value={scorers} onChange={(e) => setScorers(Number(e.target.value))} />
          </label>
          <label className={fieldLabel}>
            Results files (CSV)
            <input ref={fileInput} className={input} type="file" accept=".csv,text/csv" multiple onChange={onFiles} />
          </label>
        </div>
        {files.length > 0 && <p className="text-sm text-gray-600 dark:text-gray-400">Files: {files.join(", ")}</p>}

        {parsed && parsed.problems.length > 0 && (
          <div role="alert" className="rounded border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 px-3 py-2 text-sm">
            <p className="font-semibold mb-1">Fix these in the sheet, download it again and re-upload:</p>
            <ul className="list-disc pl-5 space-y-0.5">
              {parsed.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}

        {preview.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-600 dark:text-gray-400">
                  <th className="py-1 pr-3 font-medium">Race</th>
                  <th className="py-1 pr-3 font-medium">Finishers</th>
                  <th className="py-1 pr-3 font-medium">Did not finish</th>
                  <th className="py-1 font-medium">Top three</th>
                </tr>
              </thead>
              <tbody>
                {preview.map(({ race, standings }) => (
                  <tr key={raceLabel(race)} className="border-t border-gray-200 dark:border-gray-700">
                    <td className="py-1.5 pr-3 font-medium">{raceLabel(race)}</td>
                    <td className="py-1.5 pr-3">{standings.finisherCount}</td>
                    <td className="py-1.5 pr-3">{race.entries.length - standings.finisherCount}</td>
                    <td className="py-1.5">
                      {standings.teams.filter((team) => team.rank <= 3).map((team) => `${collegeName(team.collegeId)} ${team.points}`).join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <button type="button" disabled={!ready || busy} onClick={save}
          className={`px-4 py-2 rounded text-white font-semibold transition-colors ${ready && !busy ? "bg-blue-600 hover:bg-blue-700" : "bg-gray-400 dark:bg-gray-700 cursor-not-allowed"}`}>
          {busy ? "Saving…" : target === NEW ? "Save results" : "Replace results"}
        </button>
      </section>
    </div>
  );
};

export default withRoleProtectedRoute(SpecialGamesAdminPage, (viewer) => viewer.can.editSchedule);
