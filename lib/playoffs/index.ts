import "server-only"
import { getRankings, POWER_RANKINGS } from "@/lib/power-rankings"
import { getStats } from "@/app/statistics/_lib/data"
import { playedSides, seasonResults, type Side } from "@/app/statistics/_lib/stats"
import { buildBracket } from "./bracket"
import { storylines } from "./context"
import { buildLadder } from "./ladder"
import { leagueAsOf, phaseOf } from "./phase"
import { seedTable } from "./seeds"
import type { Bracket, Ladder, Matchup, Phase, Seed } from "./types"

export * from "./types"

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
  storylines: string[]
  sides: Side[] // every played side up to the replay point, for head-to-heads
}

// Seasons the playoff rules apply to (three playoff weeks), newest first
export async function playoffSeasons(): Promise<number[]> {
  const { league, seasons } = await getStats()
  return seasons.filter((y) => league.weeks.filter((w) => w.year === y && w.is_playoff).length === 3)
}

// The matchups the page is about right now: the next round's, or the final once it's played
export function currentMatchups(home: Pick<PlayoffHome, "phase" | "bracket">): Matchup[] {
  const { phase, bracket } = home
  if (phase.kind === "round") return bracket.rounds[phase.round - 1].games
  if (phase.kind === "champion") return bracket.rounds[2].games
  return []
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
  const champions = Object.fromEntries(
    seasonResults(league, sides)
      .filter((r) => r.year < year && r.champion)
      .map((r) => [r.year, r.champion!])
  )
  const lines = storylines({ matchups: currentMatchups({ phase, bracket }), sides, year, champions, ladder, phase })

  return { year, live, asOf, phase, seeds, bracket, ladder, ranks, champions, storylines: lines, sides }
}

// This season's latest power rankings by manager, with Andy's blurb when there is one
function latestRanks() {
  const latest = POWER_RANKINGS.at(-1)
  if (!latest) return null
  return Object.fromEntries(
    getRankings(POWER_RANKINGS, latest.week).map((r) => [r.name, { rank: r.newRank, blurb: r.andyDescription ?? r.description ?? r.loganDescription }])
  )
}

