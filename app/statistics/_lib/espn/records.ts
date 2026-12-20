// All-time records only ESPN's data can set: single weeks by players and lineups

import { pts, type RosterBase } from "./base"
import { projectedUpsets } from "./projections"
import { playerGames } from "./scoring"

// A record as a stat tile shows it
export type RecordTile = { label: string; value: string; detail: string }

const best = <T,>(xs: T[], score: (x: T) => number) => (xs.length ? xs.reduce((a, b) => (score(b) > score(a) ? b : a)) : null)
const f1 = (x: number) => x.toFixed(1)

export function espnGameRecords(base: RosterBase) {
  const starter = best(base.allStarts, pts)
  const bench = best(base.rostered.filter((s) => s.slot === "BE"), pts)
  const left = best(base.weeks, (w) => w.optimal - w.started)
  const upset = projectedUpsets(base, "all", 1)[0]
  const at = (year: number, week: string) => `${year} ${week}`
  const tiles: RecordTile[] = [
    ...(starter
      ? [{ label: "Most by a starter", value: f1(pts(starter)), detail: `${base.name(starter.player_id)} for ${starter.manager}, ${at(starter.year, base.week(starter.year, starter.period))}` }]
      : []),
    ...(bench
      ? [{ label: "Most on a bench", value: f1(pts(bench)), detail: `${base.name(bench.player_id)}, benched by ${bench.manager}, ${at(bench.year, base.week(bench.year, bench.period))}` }]
      : []),
    ...(left ? [{ label: "Most left on the bench", value: f1(left.optimal - left.started), detail: `${left.manager}, ${at(left.year, left.short)}` }] : []),
    ...(upset
      ? [{ label: "Biggest upset vs projections", value: f1(upset.gap), detail: `${upset.winner} over ${upset.loser}, ${at(upset.year, upset.short)}` }]
      : []),
  ]
  return { tiles, games: playerGames(base, "all", 10, base.allStarts) }
}
