import type { Week } from "@/lib/league"
import type { Bracket, Ladder, Matchup, Seed } from "./types"

// One team's way through the championship bracket or the toilet bowl, game by game, for the champion
// and last-place cards. Only played games (and a Round 1 bye) are listed.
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
  if (!me || !them || me.won == null) return null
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
