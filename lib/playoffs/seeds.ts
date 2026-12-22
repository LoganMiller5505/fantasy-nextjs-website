import type { Division } from "@/lib/league"
import { playoffSeeds, standings, type Side } from "@/app/statistics/_lib/stats"
import type { Seed } from "./types"

// Seeds 1–12 from one season's regular-season sides, by the league's seeding rule (stats.ts):
// division winners first, then everyone else, each by record then points for.
export function seedTable(regularSides: Side[], division: (manager: string) => Division | null): Seed[] {
  const table = standings(regularSides)
  const order = playoffSeeds(table, division)
  const row = new Map(table.map((r) => [r.manager, r]))
  // playoffSeeds puts the division winners first, one per division
  const divisions = new Set(order.map(division).filter((d) => d != null)).size
  return order.map((manager, i) => {
    const r = row.get(manager)!
    return { seed: i + 1, manager, wins: r.wins, losses: r.losses, pf: r.pf, division: division(manager), divisionWinner: i < divisions }
  })
}
