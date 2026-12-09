import "server-only"
import type { League } from "@/lib/league"
import { getRankings, POWER_RANKINGS } from "@/lib/power-rankings"
import { getCurrentRace, getStats, kept } from "@/app/statistics/_lib/data"
import { raceFromInput, type RaceFormat } from "@/app/statistics/_lib/playoff-race"
import { managersIn, playedSides, seasonResults, type Side } from "@/app/statistics/_lib/stats"
import { buildBracket } from "./bracket"
import { getPlayoffContent, type RoundContent } from "./content"
import { storylines } from "./context"
import { buildLadder } from "./ladder"
import { leagueAsOf, phaseOf } from "./phase"
import { seedTable } from "./seeds"
import type { Bracket, Ladder, Matchup, Phase, Seed } from "./types"

export type { RoundContent } from "./content"
export * from "./types"

export type RaceRow = NonNullable<ReturnType<typeof raceFromInput>>["rows"][number]

// Everything a playoff home page concept draws from, for the live season or a replayed one
export type PlayoffHome = {
  year: number
  live: boolean
  asOf: number | null
  phase: Phase
  seeds: Seed[]
  bracket: Bracket
  ladder: Ladder
  odds: RaceRow[] | null // phase "clinching" only
  ranks: Record<string, { rank: number; blurb?: string }> | null // live only (power rankings are this season's)
  champions: Record<number, string> // earlier seasons' champions
  storylines: string[]
  content: RoundContent[] // live only
  sides: Side[] // every played side up to the replay point, for head-to-heads
}

// The bracket format these rules know: six teams, two byes, three playoff weeks
export const PLAYOFF_SPOTS = 6
export const PLAYOFF_BYES = 2

// Seasons the playoff rules apply to (three playoff weeks), newest first
export async function playoffSeasons(): Promise<number[]> {
  const { league, seasons } = await getStats()
  return seasons.filter((y) => league.weeks.filter((w) => w.year === y && w.is_playoff).length === 3)
}

// The matchups the page is about right now: the next round's, the final once it's played, or the
// projected first round while seeds are still settling
export function currentMatchups(home: Pick<PlayoffHome, "phase" | "bracket">): Matchup[] {
  const { phase, bracket } = home
  if (phase.kind === "round") return bracket.rounds[phase.round - 1].games
  if (phase.kind === "champion") return bracket.rounds[2].games
  return bracket.rounds[0].games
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

  const odds =
    phase.kind !== "clinching" ? null : live ? ((await getCurrentRace())?.rows ?? null) : await replayOdds(league, season, year, asOf)

  const ranks = live ? latestRanks() : null
  const champions = Object.fromEntries(
    seasonResults(league, sides)
      .filter((r) => r.year < year && r.champion)
      .map((r) => [r.year, r.champion!])
  )
  const lines = storylines({ matchups: currentMatchups({ phase, bracket }), sides, year, champions, ladder, phase })
  const content = live ? await getPlayoffContent(year) : []

  return { year, live, asOf, phase, seeds, bracket, ladder, odds, ranks, champions, storylines: lines, content, sides }
}


// A replayed season's odds as they stood at `asOf`, rebuilt from its own results and schedule with
// its own format. The simulation takes seconds, so each (season, week) is worked out once and kept.
async function replayOdds(league: League, season: Side[], year: number, asOf: number | null) {
  return kept(["home-replay", String(year), String(asOf)], () => {
    const division = new Map(league.teams.filter((t) => t.year === year).map((t) => [t.manager, t.division]))
    const format: RaceFormat = { year, managers: managersIn(league, year), division, spots: PLAYOFF_SPOTS, byes: PLAYOFF_BYES }
    const regular = new Set(league.weeks.filter((w) => w.year === year && !w.is_playoff).map((w) => w.week_no))
    const remaining = league.games
      .filter((g) => g.year === year && regular.has(g.week_no) && g.points == null && g.manager < g.opponent)
      .map((g) => ({ manager: g.manager, opponent: g.opponent, week_no: g.week_no }))
    return raceFromInput(format, season.filter((s) => !s.playoff), remaining)?.rows ?? null
  })
}

// This season's latest power rankings by manager, with Andy's blurb when there is one
function latestRanks() {
  const latest = POWER_RANKINGS.at(-1)
  if (!latest) return null
  return Object.fromEntries(
    getRankings(POWER_RANKINGS, latest.week).map((r) => [r.name, { rank: r.newRank, blurb: r.andyDescription ?? r.description ?? r.loganDescription }])
  )
}

