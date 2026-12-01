// Record odds: how likely each manager's record was, given the scores they actually put up and who
// they happened to play. Every regular-season game gets the chance the manager's score that week
// beats the opponent, with the opponent modelled as in the playoff race (score-model.ts), and those
// chances add up to the odds of every record the season could have ended on.

import { groupBy, inScope, record, round, sum, type Scope, type Side } from "./stats"
import { scoreChance, scoreModel, type ScoreModel } from "./score-model"

// The odds of each number of wins after one more game, won with chance p
function step(dist: number[], p: number) {
  const next = new Array<number>(dist.length + 1).fill(0)
  dist.forEach((d, k) => {
    next[k] += d * (1 - p)
    next[k + 1] += d * p
  })
  return next
}

// The chance of each number of wins, from games won with chances `ps`, taken as independent: the
// Poisson binomial. dist[k] is the chance of exactly k wins.
export const winDistribution = (ps: number[]) => ps.reduce(step, [1])

// The odds of each number of wins across two independent sets of games
function combine(a: number[], b: number[]) {
  const out = new Array<number>(a.length + b.length - 1).fill(0)
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] += x * y)))
  return out
}

// Points across a standard normal, every quarter of a standard deviation out to six, with their
// weights: enough to average a smooth function of a normal draw to many decimal places
const Z = Array.from({ length: 49 }, (_, i) => -6 + i / 4)
const Z_WEIGHT = (() => {
  const w = Z.map((z) => Math.exp(-(z * z) / 2))
  const total = sum(w)
  return w.map((x) => x / total)
})()

type Forecast = { side: Side; chance: number; opp: ScoreModel }

// Each game in `season` (one season's regular-season sides), with the chance the manager's actual
// score that week beats the opponent, going by the opponent's form over every other week of the
// season (so far, for one in progress). The game's own week is left out, so the opponent's score
// in it can't vouch for itself.
function forecasts(season: Side[]): Forecast[] {
  const managers = [...new Set(season.map((s) => s.manager))]
  return [...groupBy(season, (s) => s.week_no)].flatMap(([week, games]) => {
    const model = scoreModel(managers, season.filter((s) => s.week_no !== week))
    return games.map((s) => {
      const opp = model.get(s.opponent)!
      return { side: s, chance: scoreChance(s.pf, opp), opp }
    })
  })
}

// The odds of each number of wins across `games`. Games against different opponents are
// independent, but games against the same opponent in a season aren't quite: however good that
// opponent really is, it's the same in both. So each opponent's games are worked out together,
// averaging over their true level, and the opponents are then combined. Each game's own chance is
// unchanged by this; only the spread of records is.
function recordDistribution(games: Forecast[]) {
  return [...groupBy(games, (g) => `${g.side.year}|${g.side.opponent}`)]
    .map(([, theirs]) =>
      theirs.length === 1
        ? winDistribution([theirs[0].chance])
        : Z.reduce(
            (dist, z, i) => {
              const given = winDistribution(theirs.map((g) => scoreChance(g.side.pf, g.opp, g.opp.mean + g.opp.doubt * z)))
              return dist.map((d, k) => d + Z_WEIGHT[i] * given[k])
            },
            new Array<number>(theirs.length + 1).fill(0)
          )
    )
    .reduce(combine, [1])
}

// One game in a manager's log. `lose`: the chance, in percent, that the opponent beat the
// manager's actual score that week, their score drawn from their form over the rest of the season.
export type OddsGame = {
  year: number
  short: string
  opponent: string
  win: boolean
  pf: number
  pa: number
  lose: number
  record: string
  streak: Streak
}

// The win or loss streak a manager is on after a game ("W3", "L2"), and the odds, in percent, of
// winning (or losing) every game in it with the scores they put up. Streaks start over each season.
export type Streak = { label: string; odds: number }

// A whole streak of two or more games, from its first week to the last (`from`, `to`: "W3", "W7").
// `current`: still going, as of the latest week played.
export type StreakRun = Streak & { year: number; from: string; to: string; win: boolean; current: boolean }

// Percents throughout. `dist`: the odds of each number of wins, 0 up to every game won.
export type RecordOddsRow = {
  player: string
  record: string
  wins: number
  games: number
  forecastW: number
  same: number
  worse: number
  better: number
  dist: number[]
  log: OddsGame[]
  // The streak after their latest game
  streak: Streak
  // Every streak of two or more games, each at its full length
  streaks: StreakRun[]
  // Their UPSETS luckiest wins (likeliest to have lost) and unluckiest losses (likeliest to have
  // won), kept apart from `log` so the career view, which has no log, still has them
  upsets: OddsGame[]
}

const UPSETS = 5

// A chance in percent, to four significant figures of itself or of its gap to 100%, so a long
// shot like 0.0032% (or a near-lock like 99.82%) keeps its digits
const percent = (p: number) => {
  const x = p * 100
  return x <= 50 ? Number(x.toPrecision(4)) : 100 - Number((100 - x).toPrecision(4))
}

export function recordOdds(sides: Side[], scope: Scope): RecordOddsRow[] {
  const regular = sides.filter((s) => !s.playoff && inScope(scope)(s))
  // Each season forecasts from its own scores; double weeks leave the luck pool, as in luckRows
  const games = [...groupBy(regular, (s) => s.year)]
    .flatMap(([, season]) => forecasts(season))
    .filter(({ side }) => !side.double)
    .sort((a, b) => a.side.year - b.side.year || a.side.week_no - b.side.week_no)

  // The latest regular-season week played in the league, whatever the scope: a streak that runs
  // up to it is still going
  const latest = sides
    .filter((s) => !s.playoff)
    .reduce<Side | undefined>((a, s) => (!a || s.year > a.year || (s.year === a.year && s.week_no > a.week_no) ? s : a), undefined)
  return [...groupBy(games, (g) => g.side.manager)]
    .map(([player, mine]) => {
      let wins = 0
      // Where the current streak began: a new season or a flip between winning and losing ends it
      let start = 0
      const log = mine.map(({ side, chance }, i): OddsGame => {
        wins += side.win ? 1 : 0
        const prev = mine[i - 1]?.side
        if (!prev || prev.year !== side.year || prev.win !== side.win) start = i
        // Odds of the streak: the chance every game in it went the way it did, worked out like the
        // record odds, so an opponent met twice within it counts as the same team both times
        const run = recordDistribution(mine.slice(start, i + 1))
        return {
          year: side.year,
          short: side.short,
          opponent: side.opponent,
          win: side.win,
          pf: side.pf,
          pa: side.pa,
          lose: percent(1 - chance),
          record: record(wins, i + 1 - wins),
          streak: { label: `${side.win ? "W" : "L"}${i + 1 - start}`, odds: percent(side.win ? run.at(-1)! : run[0]) },
        }
      })
      // A streak at its full length: the game after it starts a new one, or there isn't one yet
      const streaks = log.flatMap((g, i): StreakRun[] => {
        const next = log[i + 1]
        const games = Number(g.streak.label.slice(1))
        if ((next && next.year === g.year && next.win === g.win) || games < 2) return []
        const current = !next && g.year === latest?.year && g.short === latest?.short
        return [{ ...g.streak, year: g.year, from: log[i - games + 1].short, to: g.short, win: g.win, current }]
      })
      const upsets = [
        ...log.filter((g) => g.win).sort((a, b) => b.lose - a.lose).slice(0, UPSETS),
        ...log.filter((g) => !g.win).sort((a, b) => a.lose - b.lose).slice(0, UPSETS),
      ]
      const dist = recordDistribution(mine)
      return {
        player,
        record: record(wins, mine.length - wins),
        wins,
        games: mine.length,
        forecastW: round(sum(mine.map((g) => g.chance)), 1),
        same: percent(dist[wins]),
        worse: percent(sum(dist.slice(0, wins))),
        better: percent(sum(dist.slice(wins + 1))),
        // Only charted, so two decimals will do
        dist: dist.map((p) => round(p * 100, 2)),
        log,
        streak: log.at(-1)!.streak,
        streaks,
        upsets,
      }
    })
    .sort((a, b) => b.better - a.better || a.worse - b.worse)
}
