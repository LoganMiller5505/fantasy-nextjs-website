import type { Week } from "@/lib/league"
import type { Side } from "@/app/statistics/_lib/stats"
import { fifthPlaceWeeks } from "./standings"
import type { Bracket, Ladder, Matchup, Seed } from "./types"

// One team's way through the championship bracket or the loser's bracket, game by game, for the champion
// and last-place cards and the final standings' details. Only played games (and a Round 1 bye) are
// listed.
export type RunGame = {
  label: string
  week: number
  double: boolean // the game covers two NFL weeks
  bye: boolean
  opponent: string | null
  opponentSeed: number | null
  points: number | null
  against: number | null
  won: boolean | null
}

export type SeasonEnd = {
  manager: string
  seed: number
  regularRecord: [number, number]
  regularPpg: number
  run: RunGame[]
  record: [number, number] // in the run
  points: number // in the run
  ppg: number // in the run, a double week's points halved
}

const isDouble = (weeks: Week[], week: number) => weeks.some((w) => w.week_no === week && w.is_double_week)

function gameFor(m: Matchup, manager: string, label: string, week: number, double: boolean): RunGame | null {
  const [me, them] = m.a.manager === manager ? [m.a, m.b] : m.b.manager === manager ? [m.b, m.a] : [null, null]
  // Only played games: one decided early, before its row exists, has no points yet
  if (!me || !them || me.won == null || me.points == null) return null
  return { label, week, double, bye: false, opponent: them.manager, opponentSeed: them.seed, points: me.points, against: them.points, won: me.won }
}

const roundLabel = (round: number, m: Matchup) =>
  m.kind === "title" ? "Final" : m.kind === "third" ? "3rd-place game" : round === 1 ? "Round 1" : "Semifinal"

export function bracketRun(bracket: Bracket, weeks: Week[], manager: string): RunGame[] {
  return bracket.rounds.flatMap((r) => {
    const double = isDouble(weeks, r.week)
    if (r.byes.some((s) => s.manager === manager))
      return [{ label: `Round ${r.round}`, week: r.week, double, bye: true, opponent: null, opponentSeed: null, points: null, against: null, won: null }]
    return r.games.flatMap((m) => gameFor(m, manager, roundLabel(r.round, m), r.week, double) ?? [])
  })
}

export function bowlRun(ladder: Ladder, weeks: Week[], manager: string): RunGame[] {
  return ladder.weeks.flatMap((w) => w.games.flatMap((m) => gameFor(m, manager, `Week ${w.week}`, w.week, isDouble(weeks, w.week)) ?? []))
}

export function seasonEnd(seed: Seed, run: RunGame[]): SeasonEnd {
  const played = run.filter((g) => !g.bye)
  const points = played.reduce((t, g) => t + (g.points ?? 0), 0)
  const perGame = played.reduce((t, g) => t + (g.points ?? 0) / (g.double ? 2 : 1), 0)
  return {
    manager: seed.manager,
    seed: seed.seed,
    regularRecord: [seed.wins, seed.losses],
    regularPpg: seed.pf / (seed.wins + seed.losses || 1),
    run,
    record: [played.filter((g) => g.won).length, played.filter((g) => g.won === false).length],
    points,
    ppg: played.length ? perGame / played.length : 0,
  }
}

// A Round 1 loser's games after Round 1, against the other Round 1 loser: the ones that decide 5th
// place, and any after those as consolation games
function fifthPlaceRun(input: { year: number; seeds: Seed[]; playoffSides: Side[]; playoffWeeks: Week[] }, manager: string): RunGame[] {
  const { year, seeds, playoffSides, playoffWeeks } = input
  const counted = fifthPlaceWeeks(year, playoffWeeks)
  const first = Math.min(...playoffWeeks.map((w) => w.week_no))
  return playoffSides
    .filter((s) => s.manager === manager && s.week_no > first)
    .sort((a, b) => a.week_no - b.week_no)
    .map((s) => ({
      label: counted.includes(s.week_no) ? "5th-place game" : "Consolation",
      week: s.week_no,
      double: s.double,
      bye: false,
      opponent: s.opponent,
      opponentSeed: seeds.find((x) => x.manager === s.opponent)?.seed ?? null,
      points: s.pf,
      against: s.pa,
      won: s.win,
    }))
}

// Every team's season end: bracket teams through the bracket (Round 1 losers on into the 5th-place
// games), the rest through the loser's bracket
export function seasonEnds(input: {
  year: number
  seeds: Seed[]
  bracket: Bracket
  ladder: Ladder
  playoffSides: Side[]
  playoffWeeks: Week[]
}): Record<string, SeasonEnd> {
  const { seeds, bracket, ladder, playoffWeeks } = input
  return Object.fromEntries(
    seeds.map((seed) => {
      const m = seed.manager
      const run =
        seed.seed <= 6
          ? [...bracketRun(bracket, playoffWeeks, m), ...(bracket.outIn[m] === 1 ? fifthPlaceRun(input, m) : [])]
          : bowlRun(ladder, playoffWeeks, m)
      return [m, seasonEnd(seed, run)]
    })
  )
}
