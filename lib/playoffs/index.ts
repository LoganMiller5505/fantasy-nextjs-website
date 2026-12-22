import "server-only"
import type { Game, League } from "@/lib/league"
import { getStats } from "@/app/statistics/_lib/data"
import { playedSides, seasonResults, type Side } from "@/app/statistics/_lib/stats"
import { buildBracket } from "./bracket"
import { getEspnMatchups } from "./espn"
import { espnFinals, withEspnFinals } from "./espn-finals"
import { playoffAppearances } from "./context"
import { buildLadder } from "./ladder"
import type { Decided } from "./pairs"
import { leagueAsOf, phaseOf } from "./phase"
import { seedTable } from "./seeds"
import { finalStandings, type FinalPlace } from "./standings"
import { seasonEnds, type SeasonEnd } from "./run"
import { playoffStatus, type PlayoffStatus } from "./status"
import type { Bracket, Ladder, Phase, Seed } from "./types"

export * from "./types"
export type { PlayoffStatus } from "./status"
export type { FinalPlace } from "./standings"
export type { RunGame, SeasonEnd } from "./run"

// Everything a playoff home page concept draws from, for the live season or a replayed one
export type PlayoffHome = {
  year: number
  live: boolean
  asOf: number | null
  phase: Phase
  seeds: Seed[]
  bracket: Bracket
  ladder: Ladder
  champions: Record<number, string> // earlier seasons' champions
  appearances: Record<string, number> // championship brackets made, this season's included
  standings: FinalPlace[] | null // places 1-12, once the season is over
  status: Record<string, PlayoffStatus> // where each team stands, for tagging the power rankings
  ends: Record<string, SeasonEnd> // each team's regular season and run through the bracket or the loser's bracket
  sides: Side[] // every played side up to the replay point, for head-to-heads
}

// The season being played (the newest with data)
export async function currentSeason(): Promise<number> {
  return (await getStats()).current
}

// Seasons the playoff rules apply to (three playoff weeks), newest first
export async function playoffSeasons(): Promise<number[]> {
  const { league, seasons } = await getStats()
  return seasons.filter((y) => league.weeks.filter((w) => w.year === y && w.is_playoff).length === 3)
}

// `decided`: games of the live round ESPN has settled before the week is final (live.ts decidedGames).
// Their winners move on in the bracket and the loser's bracket, for the live season only. The
// season-over page (final standings, season-end cards) still waits for the last week to be final.
export async function getPlayoffHome(opts: { year: number | null; asOf: number | null; decided?: Decided[] }): Promise<PlayoffHome> {
  const stats = await getStats()
  const year = opts.year ?? stats.current
  const live = year === stats.current && opts.asOf == null
  const asOf = live ? null : opts.asOf
  // The live season also takes in playoff weeks ESPN has finished but the Sheet hasn't uploaded yet
  const filled = live ? await liveFinals(stats.league, year) : []
  const league = live ? withEspnFinals(stats.league, filled) : leagueAsOf(stats.league, year, asOf)
  const sides = live && !filled.length ? stats.sides : playedSides(league)

  const season = sides.filter((s) => s.year === year)
  const division = new Map(league.teams.filter((t) => t.year === year).map((t) => [t.manager, t.division]))
  const seeds = seedTable(season.filter((s) => !s.playoff), (m) => division.get(m) ?? null)
  const playoffWeeks = league.weeks.filter((w) => w.year === year && w.is_playoff)
  const playoffSides = season.filter((s) => s.playoff)
  const decided = live ? (opts.decided ?? []) : []
  const bracket = buildBracket(seeds, playoffSides, playoffWeeks, decided)
  const ladder = buildLadder(seeds, playoffSides, playoffWeeks, decided)
  const phase = phaseOf(league, year)

  const results = seasonResults(league, sides)
  const champions = Object.fromEntries(results.filter((r) => r.year < year && r.champion).map((r) => [r.year, r.champion!]))
  const appearances = playoffAppearances(results, year, seeds.slice(0, 6).map((s) => s.manager))

  const standings = phase.kind === "champion" ? finalStandings({ year, seeds, bracket, ladder, playoffSides, playoffWeeks }) : null
  const status = playoffStatus(seeds, bracket, ladder)
  const ends = seasonEnds({ year, seeds, bracket, ladder, playoffSides, playoffWeeks })
  return { year, live, asOf, phase, seeds, bracket, ladder, champions, appearances, standings, status, ends, sides }
}

// ESPN's finished playoff weeks for the live season. If ESPN can't be read, the Sheet's rows are all
// there is, as before.
async function liveFinals(league: League, year: number): Promise<Game[]> {
  try {
    return espnFinals(await getEspnMatchups(year), league, year)
  } catch (e) {
    // Just the error's name: a database error can carry connection details
    console.error("Playoffs: couldn't read ESPN's playoff games, using the Sheet's only:", e instanceof Error ? e.name : "unknown error")
    return []
  }
}
