// Firestore documents of schema v3, one type per
// collection. Types only, no runtime code: the server data layer
// (src/server/data), the API contract (src/lib/api) and the browser
// listeners import them. Paths live in src/lib/paths.ts. The schema before v3
// is described in git tag v3-migration (src/types/legacy.ts).
//
// Everything that belongs to a season lives under seasons/{seasonId} (D29);
// global are accounts, configuration and short-lived login
// attempts. References are ids:
// collegeId = the college's abbreviation ("MY"), sportId = the sports doc id,
// userId / playerId = the account's id: an email for accounts made before
// November 2026, "netid-<netid>" for newer ones (a guest player has
// "guest-<random>"). Ids are opaque: an email to contact someone is
// users/{id}.email, never the id. A field
// whose value is unknown or doesn't apply is stored as null, not left out.

/**
 * A stored timestamp. Structural, so the Admin SDK's and the browser SDK's
 * Timestamp classes both fit.
 */
export interface StoredTimestamp {
  readonly seconds: number;
  readonly nanoseconds: number;
  toDate(): Date;
  toMillis(): number;
}

/** A document's data plus its id. */
export type WithId<T> = T & { id: string };

/** A calendar day in Eastern time, "yyyy-mm-dd" (the league's day, D34). */
export type EasternDate = string;

// ── Global: config/app, users, loginAttempts ──────────────────────────────

/** config/app: the current season and feature switches. */
export interface AppConfigDoc {
  currentSeasonId: string;
  features: {
    /** U11 "My stats" in the Hub, hidden until attendance is tracked (D33). */
    myStats: boolean;
  };
}

/** Roles that hold across seasons. Season roles are on the player (SeasonRole). */
export type GlobalRole = "admin" | "dev";

/**
 * Where a user's name comes from. The person sets it while it's "none",
 * "self" or "staff" (a captain's or supervisor's label for a NetID the
 * directory couldn't name: unverified); Yalies' replaces those and is
 * locked; an admin's overrides everything and is locked until an admin
 * gives it back.
 */
export type NameSource = "none" | "self" | "staff" | "yalies" | "admin";

/** A directory lookup's result (server/directory.ts). */
export type DirectoryOutcome = "found" | "partial" | "not-found" | "unavailable";

/** users/{id}.directory: the last directory lookup of their NetID, and when the next may run. */
export interface DirectoryState {
  /** null while the first lookup runs. */
  outcome: DirectoryOutcome | null;
  checkedAt: StoredTimestamp | null;
  /** No new lookup before this (a running one claims the slot first). */
  nextAt: StoredTimestamp;
}

/**
 * users/{userId}: identity across seasons. userId = an email (accounts from
 * before November 2026) or "netid-<netid>" (newer ones, the same id as the
 * placeholder player the NetID may already have). Old docs also hold frozen
 * fields (mRoles, college, role, sportsCaptainOf, betting totals, username)
 * and firstname/lastname, read only through server/data/users.ts readUser.
 */
export interface UserDoc {
  /** Contact address; null: none known yet. */
  email: string | null;
  /** The full name; null: none known (shown as the NetID). */
  name: string | null;
  nameSource: NameSource;
  /** Their Yale NetID, recorded at login since Phase 3A (null: not seen since; guests have no user). */
  netid: string | null;
  roles: GlobalRole[];
  /** The user's first own login; null = created for them by a captain/supervisor (U10). */
  claimedAt: StoredTimestamp | null;
  /** Who created the account for them (U10); null = they did, by logging in. */
  createdBy: string | null;
  /** null: never looked up since November 2026. */
  directory: DirectoryState | null;
}

/** loginAttempts/{stateHash}: private, single-use browser binding before CAS login. */
export interface LoginAttemptDoc {
  /** SHA-256 of the independent HttpOnly browser proof; never the proof itself. */
  browserHash: string;
  /** Sanitized local path; the callback never trusts a new return destination. */
  from: string;
  /** Checked synchronously; Firestore TTL only cleans up abandoned attempts. */
  expiresAt: StoredTimestamp;
}

// ── seasons/{seasonId} ─────────────────────────────────────────────────────

/** The academic calendar terms; some sports run throughout the season. */
export type Term = "fall" | "winter" | "spring";

/** seasons/{seasonId}, e.g. "2026-2027". */
export interface SeasonDoc {
  /** As shown, e.g. "2026-2027". */
  label: string;
  startYear: number;
  currentTerm: Term;
  championCollegeId: string | null;
  celebrationActive: boolean;
  championshipUpdatedAt: StoredTimestamp | null;
}

/** seasons/{s}/sports/{sportId}: the season's lineup (ids = the old sports doc ids). */
export interface SportDoc {
  name: string;
  emoji: string;
  /** Miscellaneous sports are available in every academic calendar term. */
  term: Term | "miscellaneous";
  pointsForWin: number;
  active: boolean;
}

/** The fields a standing counts (a result changes them; scoring is the only writer). */
export interface StandingStats {
  points: number;
  games: number;
  wins: number;
  losses: number;
  ties: number;
  forfeits: number;
}

/** seasons/{s}/colleges/{collegeId}: a college and its standing this season. */
export interface CollegeDoc extends StandingStats {
  name: string;
  abbreviation: string;
  rank: number;
  /** The rank before the day's first re-rank (the leaderboard's rank change). */
  prevRank: number;
  /** The day of the last rank snapshot. */
  rankDate: EasternDate;
}

/**
 * seasons/{s}/colleges/{c}/teams/{sportId}: a college's team in a sport.
 * Created on first use (a captain or a scored game).
 */
export interface TeamDoc {
  seasonId: string;
  collegeId: string;
  sportId: string;
  captainIds: string[];
  games: number;
  wins: number;
  losses: number;
  ties: number;
  forfeits: number;
  pointsFor: number;
  pointsAgainst: number;
}

/** seasons/{s}/colleges/{c}/adjustments/{id}: a manual point change (P7, feature later). */
export interface AdjustmentDoc {
  points: number;
  reason: string;
  by: string;
  at: StoredTimestamp;
}

/** seasons/{s}/colleges/{c}/mvps/{awardId}: one weekly MVP. */
export interface MvpDoc {
  seasonId: string;
  collegeId: string;
  /** The season week, 1-based. */
  week: number;
  playerId: string;
  name: string;
  /** null for migrated awards (not recorded before). */
  awardedBy: string | null;
  awardedAt: StoredTimestamp | null;
}

export type SeasonRole = "supervisor" | "college_rep";

/** Who assigned a season college: the Yale directory, an admin, or the site before November 2026 (verified). */
export type CollegeSource = "yalies" | "admin" | "legacy";

/** One college assignment of a season player (account plan 4c); collegeId null: an admin cleared it. */
export interface CollegeAssignment {
  collegeId: string | null;
  source: CollegeSource;
  since: StoredTimestamp;
}
export type JoinedVia = "login" | "captain" | "supervisor" | "admin" | "migration";

/**
 * seasons/{s}/players/{playerId}: a person's membership in the season (D30),
 * created on their first login of the season or when a captain/supervisor
 * adds them. playerId = their user id, a NetID no account has yet
 * ("netid-<netid>", a placeholder; userId null) or "guest-<random>".
 */
export interface PlayerDoc {
  seasonId: string;
  /** The current college (from Yalies, or an admin); null: unassigned. Never carried over from another season. */
  collegeId: string | null;
  /**
   * Every assignment, oldest first. Absent on docs from before November
   * 2026: their college counts as assigned (verified) when they joined.
   */
  collegeHistory?: CollegeAssignment[];
  name: string;
  /** null for a guest. */
  userId: string | null;
  roles: SeasonRole[];
  joinedAt: StoredTimestamp;
  joinedVia: JoinedVia;
}

// ── Matches ────────────────────────────────────────────────────────────────

export type Stage = "regular" | "playoff";
export type Division = "blue" | "green" | "final";
export type MatchStatus = "scheduled" | "final" | "cancelled";
export type Outcome = "home" | "away" | "draw" | "double_forfeit";

export interface MatchResult {
  /** null only for old results recorded without a score. */
  homeScore: number | null;
  awayScore: number | null;
  outcome: Outcome;
  /** The losing side forfeited (a double forfeit has outcome double_forfeit). */
  forfeit: boolean;
}

/**
 * seasons/{s}/matches/{matchId}: one game. Migrated games keep their number
 * as the doc id; new ones get auto ids (D28). Byes are bracket slots, not
 * games. The bracket fields are null on regular games.
 */
export interface MatchDoc {
  seasonId: string;
  sportId: string;
  /** null while a bracket slot waits for a winner ("TBD"). */
  homeCollegeId: string | null;
  awayCollegeId: string | null;
  /** (derived) the known college ids, for "games of college X". */
  collegeIds: string[];
  startsAt: StoredTimestamp;
  venue: string | null;
  venueDetail: string | null;
  division: Division | null;
  stage: Stage;
  bracketId: string | null;
  bracketSlot: number | null;
  /** "Playoff", "Quarterfinal", "Semifinal", "Final", "Third Place". */
  round: string | null;
  homeSeed: number | null;
  awaySeed: number | null;
  /** The game the winner moves to. */
  nextMatchId: string | null;
  /** The game the loser moves to (a tournament's third place game). */
  nextLoserMatchId: string | null;
  /** The sport's points for a win when the game was created. */
  pointsForWin: number;
  status: MatchStatus;
  result: MatchResult | null;
  /** null for results recorded before v3. */
  scoredBy: string | null;
  scoredAt: StoredTimestamp | null;
  updatedAt: StoredTimestamp;
}

export type AddedBy = "self" | "captain" | "supervisor" | "legacy";
export type CaptainStatus = "confirmed" | "removed";

/** seasons/{s}/matches/{m}/roster/{playerId}: one player on one game (D34). */
export interface RosterEntryDoc {
  seasonId: string;
  matchId: string;
  sportId: string;
  collegeId: string;
  playerId: string;
  name: string;
  /** (derived) the match's start; a reschedule updates it in the same transaction. */
  startsAt: StoredTimestamp;
  addedBy: AddedBy;
  /** Who added the entry (the player for "self"); null for legacy entries. */
  addedByUser: string | null;
  signedUpAt: StoredTimestamp | null;
  captainStatus: CaptainStatus | null;
  captainBy: string | null;
  captainAt: StoredTimestamp | null;
  /** true = marked present (by a supervisor: the only attendance that counts); false = not marked; null = never recorded (legacy). */
  present: boolean | null;
  presentBy: string | null;
  presentAt: StoredTimestamp | null;
  /** The admin who confirmed this attendance though lib/attendance.ts puts it under review; absent: none. */
  attendanceConfirmedBy?: string | null;
}

export type ScoreReportStatus = "open" | "resolved";

/** seasons/{s}/matches/{m}/scoreReports/{reportId}: a user flags a wrong score. */
export interface ScoreReportDoc {
  seasonId: string;
  matchId: string;
  reason: string;
  /** The reporter's user id. */
  reportedBy: string;
  reporterName: string;
  reportedAt: StoredTimestamp;
  /** The score the reporter saw (null if the game had none). */
  scoreAtReport: { home: number | null; away: number | null };
  status: ScoreReportStatus;
  resolvedBy: string | null;
  resolvedAt: StoredTimestamp | null;
}

// ── Brackets: playoffs and tournaments ─────────────────────────────────────

export type BracketKind = "playoffs" | "tournament";

/** One slot of a bracket: a game, or a bye (the college moves on without one). */
export interface BracketSlot {
  slot: number;
  round: string;
  matchId: string | null;
  byeCollegeId: string | null;
  /** The bye college's seed (display only, D31). */
  byeSeed: number | null;
  /** The time shown on a bye (the upload's time for it); null for a game. */
  byeStartsAt: StoredTimestamp | null;
}

/** Bonus points per tournament placement. */
export interface PlacementPoints {
  first: number;
  second: number;
  third: number;
}

/** Colleges awarded each placement bonus (null = not awarded, or taken back). */
export interface Placements {
  first: string | null;
  second: string | null;
  third: string | null;
}

/** seasons/{s}/brackets/{bracketId}: a sport's playoffs or a tournament. */
export interface BracketDoc {
  seasonId: string;
  sportId: string;
  kind: BracketKind;
  name: string;
  /** The day of a one-day event (all its games on that day), else null. */
  date: EasternDate | null;
  slots: BracketSlot[];
  /** Tournaments: the third place game's slot. */
  thirdPlaceSlot: number | null;
  placementPoints: PlacementPoints | null;
  placements: Placements | null;
  createdAt: StoredTimestamp;
}

// ── Meets: special games scored by finishing place ─────────────────────────

/** Who a race is for. */
export type RaceDivision = "men" | "women" | "open";

/** One runner in one race, as the results sheet has them (not linked to an account). */
export interface RaceEntry {
  /** Their finishing place in the race, from 1; null: did not finish. */
  place: number | null;
  /** null: none recorded. */
  bib: number | null;
  /** As written at registration; null: not entered (the pages show the bib). */
  name: string | null;
  collegeId: string;
}

/** One race of a meet: a distance run by one division. */
export interface MeetRace {
  /** A slug of the distance and division ("1-mile-men"), unique in the meet. */
  id: string;
  /** As shown: "5K", "1 Mile". */
  distance: string;
  division: RaceDivision;
  /** The finishers in place order (places 1…n, each once), then those who did not finish. */
  entries: RaceEntry[];
}

/**
 * seasons/{s}/meets/{meetId}: a special game whose colleges are ranked by
 * their runners' finishing places (cross country), with every race and
 * runner in the one doc. The team scores are not stored: lib/meets.ts
 * works them out from the entries, the only source. The id is a slug of
 * the name.
 */
export interface MeetDoc {
  seasonId: string;
  name: string;
  /** The day it was held; null: not known. */
  date: EasternDate | null;
  location: string | null;
  /** How many of a college's finishers count toward its score in each race. */
  scorers: number;
  races: MeetRace[];
  createdAt: StoredTimestamp;
  updatedAt: StoredTimestamp;
  /** The user id of whoever last saved the results. */
  updatedBy: string;
}

// ── seasons/{s}/auditLog/{entryId} ─────────────────────────────────────────

/**
 * One supervisor/admin action (D32), written in the same transaction as the
 * change and kept small (server/data/auditLog.ts): `before` holds each target
 * doc as it was (null = it didn't exist), as many as fit.
 */
export interface AuditLogDoc {
  at: StoredTimestamp;
  actor: { userId: string; roles: string[] };
  action: string;
  /** The request's parameters; `{ truncated: true }` when they were too large to copy. */
  params: Record<string, unknown>;
  /** The paths of the docs the action changed or created, as many as fit. */
  targets: string[];
  before: Record<string, Record<string, unknown> | null>;
  /**
   * What was left out to keep the entry small: `copies` docs have no copy in
   * `before`, `paths` of them aren't in `targets` either. null: nothing.
   * Absent on entries from before November 2026.
   */
  truncated?: { copies: number; paths: number } | null;
}

// ── reviewRequests/{requestId} ─────────────────────────────────────────────

/** What a review request is about: their college, a game's attendance (missing too), their name. */
export type ReviewKind = "affiliation" | "attendance" | "profile";
export type ReviewStatus = "open" | "resolved" | "dismissed";

/**
 * A person asks an admin to look at something about themselves (account
 * plan, step 9); only admins resolve it (decision 3d). Server-only, like
 * the audit log.
 */
export interface ReviewRequestDoc {
  kind: ReviewKind;
  subjectUserId: string;
  seasonId: string;
  /** The game (attendance requests); null otherwise. */
  matchId: string | null;
  /** The person's explanation (and, for a name, the right one). */
  message: string;
  status: ReviewStatus;
  /** subject + kind + season + game while open, so a second open request for the same thing is refused; null once closed. */
  openKey: string | null;
  /** The admin's answer, shown to the person. */
  resolution: string | null;
  resolvedBy: string | null;
  createdAt: StoredTimestamp;
  closedAt: StoredTimestamp | null;
}
