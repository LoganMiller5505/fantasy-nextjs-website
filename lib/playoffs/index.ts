import "server-only"
import { getRankings, POWER_RANKINGS } from "@/lib/power-rankings"
import { getStats } from "@/app/statistics/_lib/data"
import { playedSides, seasonResults, type Side } from "@/app/statistics/_lib/stats"
import { buildBracket } from "./bracket"
import { playoffAppearances } from "./context"
import { buildLadder } from "./ladder"
import { leagueAsOf, phaseOf } from "./phase"
import { seedTable } from "./seeds"
import { finalStandings, type FinalPlace } from "./standings"
import { bowlRun, bracketRun, seasonEnd, type SeasonEnd } from "./run"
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
  ranks: Record<string, { rank: number; blurb?: string }> | null // live only (power rankings are this season's)
  champions: Record<number, string> // earlier seasons' champions
  appearances: Record<string, number> // championship brackets made, this season's included
  standings: FinalPlace[] | null // places 1-12, once the season is over
  status: Record<string, PlayoffStatus> // where each team stands, for tagging the power rankings
  ends: { champion: SeasonEnd | null; last: SeasonEnd | null } // how the champion and last place got there
  sides: Side[] // every played side up to the replay point, for head-to-heads
}

// Seasons the playoff rules apply to (three playoff weeks), newest first
export async function playoffSeasons(): Promise<number[]> {
  const { league, seasons } = await getStats()
  return seasons.filter((y) => league.weeks.filter((w) => w.year === y && w.is_playoff).length === 3)
}

export async function getPlayoffHome(opts: { year: number | null; asOf: number | null }): Promise<PlayoffHome> {
  const stats = await getStats()
  const year = opts.year ?? stats.current
  const live = year === stats.current && opts.asOf == null
  const asOf = live ? null : opts.asOf
  const league = live ? stats.league : leagueAsOf(stats.league, year, asOf)
  const sides = live ? stats.sides : playedSides(league)

  const season = sides.filter((s) => s.year === year)
  const division = new Map(league.teams.filter((t) => t.year === year).map((t) => [t.manager, t.division]))
  const seeds = seedTable(season.filter((s) => !s.playoff), (m) => division.get(m) ?? null)
  const playoffWeeks = league.weeks.filter((w) => w.year === year && w.is_playoff)
  const playoffSides = season.filter((s) => s.playoff)
  const bracket = buildBracket(seeds, playoffSides, playoffWeeks)
  const ladder = buildLadder(seeds, playoffSides, playoffWeeks)
  const phase = phaseOf(league, year)

  const ranks = live ? latestRanks() : null
  const results = seasonResults(league, sides)
  const champions = Object.fromEntries(results.filter((r) => r.year < year && r.champion).map((r) => [r.year, r.champion!]))
  const appearances = playoffAppearances(results, year, seeds.slice(0, 6).map((s) => s.manager))

  const standings = finalStandings({ year, seeds, bracket, ladder, playoffSides, playoffWeeks })
  const status = playoffStatus(seeds, bracket, ladder)
  const seedOf = (m: string | null) => seeds.find((s) => s.manager === m)
  const championSeed = seedOf(bracket.champion)
  const lastSeed = seedOf(ladder.lastPlace)
  const ends = {
    champion: championSeed ? seasonEnd(championSeed, bracketRun(bracket, playoffWeeks, championSeed.manager)) : null,
    last: lastSeed ? seasonEnd(lastSeed, bowlRun(ladder, playoffWeeks, lastSeed.manager)) : null,
  }
  return { year, live, asOf, phase, seeds, bracket, ladder, ranks, champions, appearances, standings, status, ends, sides }
}

// This season's latest power rankings by manager, with Andy's blurb when there is one
function latestRanks() {
  const latest = POWER_RANKINGS.at(-1)
  if (!latest) return null
  return Object.fromEntries(
    getRankings(POWER_RANKINGS, latest.week).map((r) => [r.name, { rank: r.newRank, blurb: r.andyDescription ?? r.description ?? r.loganDescription }])
  )
}
