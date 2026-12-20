// Games ESPN's projections got wrong

import { inScope, type RosterBase } from "./base"
import { round, type Scope } from "../stats"

export type Upset = {
  year: number
  short: string
  winner: string
  loser: string
  winnerProj: number
  loserProj: number
  winnerPts: number
  loserPts: number
  gap: number // how far the winner was projected behind
}

// Games where ESPN's projected underdog won, biggest gap first
export function projectedUpsets(base: RosterBase, scope: Scope, n = 10): Upset[] {
  return base.weeks
    .filter(inScope(scope))
    .filter((w) => w.side?.win && w.oppProjected != null && w.projected < w.oppProjected)
    .map((w) => ({
      year: w.year,
      short: w.short,
      winner: w.manager,
      loser: w.side!.opponent,
      winnerProj: round(w.projected, 1),
      loserProj: round(w.oppProjected!, 1),
      winnerPts: w.side!.pf,
      loserPts: w.side!.pa,
      gap: round(w.oppProjected! - w.projected, 1),
    }))
    .sort((a, b) => b.gap - a.gap)
    .slice(0, n)
}
