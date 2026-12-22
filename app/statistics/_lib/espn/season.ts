// One season at a time: each week's ESPN honours

import type { RosterBase } from "./base"
import { groupBy, round } from "../stats"

export type Honours = {
  week: string
  player: { manager: string; name: string; position: string; points: number } | null
  bench: { manager: string; benched: string; started: string; gain: number } | null
  upset: { winner: string; loser: string; gap: number } | null
  dud: { manager: string; name: string; points: number; projected: number } | null
}

// For each regular-season week: the best starter, the costliest bench call, the biggest win over
// ESPN's projections, and the starter furthest below his projection
export function weeklyHonours(base: RosterBase, year: number): Honours[] {
  return [...groupBy(base.weeks.filter((w) => w.year === year), (w) => w.week_no)].map(([, ws]) => {
    const best = <T,>(xs: T[], score: (x: T) => number) => (xs.length ? xs.reduce((a, b) => (score(b) > score(a) ? b : a)) : null)
    const top = best(ws.filter((w) => w.top), (w) => w.top!.points)
    const bench = best(ws.filter((w) => w.blunder), (w) => w.blunder!.gain)
    const upset = best(
      ws.filter((w) => w.side?.win && w.oppProjected != null && w.projected < w.oppProjected),
      (w) => w.oppProjected! - w.projected
    )
    const dud = best(ws.filter((w) => w.dud), (w) => w.dud!.projected - w.dud!.points)
    return {
      week: ws[0].short,
      player: top && { manager: top.manager, ...top.top! },
      bench: bench && { manager: bench.manager, benched: bench.blunder!.benched.name, started: bench.blunder!.started.name, gain: bench.blunder!.gain },
      upset: upset && { winner: upset.manager, loser: upset.side!.opponent, gap: round(upset.oppProjected! - upset.projected, 1) },
      dud: dud && { manager: dud.manager, ...dud.dud! },
    }
  })
}
