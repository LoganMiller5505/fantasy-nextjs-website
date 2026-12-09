import type { League } from "@/lib/league"
import type { Phase } from "./types"

// Where a season stands, from which of its weeks are scored. Scores arrive once a week, together with
// the next playoff round's games, so each phase is "last round's results, this round's matchups":
// regular       more than one regular-season week still to score (the normal home page)
// clinching     only the final regular-season week left
// round N       every week before playoff round N scored, round N not yet
// champion      the final playoff week scored
export function phaseOf(league: League, year: number): Phase {
  const weeks = league.weeks.filter((w) => w.year === year).sort((a, b) => a.week_no - b.week_no)
  const games = league.games.filter((g) => g.year === year)
  const scored = (week: number) => {
    const rows = games.filter((g) => g.week_no === week)
    return rows.length > 0 && rows.every((g) => g.points != null)
  }
  const regular = weeks.filter((w) => !w.is_playoff)
  const playoff = weeks.filter((w) => w.is_playoff)
  const left = regular.filter((w) => !scored(w.week_no))
  if (left.length > 1) return { kind: "regular" }
  if (left.length === 1) return left[0] === regular.at(-1) ? { kind: "clinching" } : { kind: "regular" }
  const next = playoff.findIndex((w) => !scored(w.week_no))
  if (next === -1) return playoff.length ? { kind: "champion" } : { kind: "regular" }
  return { kind: "round", round: (next + 1) as 1 | 2 | 3 }
}

// The league as it stood when only weeks up to `asOf` of `year` had been uploaded, for replaying a
// finished season. Later seasons are dropped so `year` is the latest. Within `year`, regular-season
// games after `asOf` stay on the schedule unscored (the schedule is known ahead), and playoff games
// after it are dropped (their rows only arrive with their scores). `asOf` null keeps all of `year`.
export function leagueAsOf(league: League, year: number, asOf: number | null): League {
  const playoff = new Set(league.weeks.filter((w) => w.year === year && w.is_playoff).map((w) => w.week_no))
  const games = league.games
    .filter((g) => g.year < year || (g.year === year && (asOf == null || g.week_no <= asOf || !playoff.has(g.week_no))))
    .map((g) => (g.year === year && asOf != null && g.week_no > asOf ? { ...g, points: null } : g))
  return {
    teams: league.teams.filter((t) => t.year <= year),
    weeks: league.weeks.filter((w) => w.year <= year),
    games,
    powerRankings: league.powerRankings.filter((p) => p.year <= year),
  }
}

// ?year=2025&asOf=15 on the preview pages. Anything unusable means the live season: a year without
// data, a repeated or non-integer value, or asOf outside 1–17. asOf only counts with a year.
export function parsePreviewParams(
  sp: Record<string, string | string[] | undefined>,
  years: number[]
): { year: number | null; asOf: number | null } {
  const int = (v: string | string[] | undefined) => (typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null)
  const y = int(sp.year)
  const year = y != null && years.includes(y) ? y : null
  if (year == null) return { year: null, asOf: null }
  const a = int(sp.asOf)
  return { year, asOf: a != null && a >= 1 && a <= 17 ? a : null }
}
