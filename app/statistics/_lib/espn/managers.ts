// One manager's players and drafts: their best players, how they draft, and their best and worst
// picks

import type { Espn } from "@/lib/espn"
import { pts, type RosterBase } from "./base"
import { draftHabits, skillPicks, type DraftPickRow } from "./draft"
import { groupBy, round, sum } from "../stats"

export type ManagerEspn = {
  mvps: { name: string; position: string; points: number; starts: number; seasons: string }[]
  bestPicks: DraftPickRow[]
  worstPicks: DraftPickRow[]
  habits: { columns: string[]; values: (number | null)[]; average: number[] } | null
}

export function managerEspn(espn: Espn, base: RosterBase): Record<string, ManagerEspn> {
  const managers = [...new Set(espn.teams.map((t) => t.manager))]
  const picks = skillPicks(espn, base, "all")
  const habits = draftHabits(espn, base, "all")
  const n = 3

  return Object.fromEntries(
    managers.map((manager) => {
      const mvps = [...groupBy(base.starts.filter((s) => s.manager === manager), (s) => s.player_id)]
        .map(([id, spots]) => ({
          name: base.name(id),
          position: base.position(id),
          points: round(sum(spots.map(pts)), 1),
          starts: spots.length,
          seasons: [...new Set(spots.map((s) => s.year))].sort().join(", "),
        }))
        .sort((a, b) => b.points - a.points)
        .slice(0, 5)
      const mine = picks.filter((p) => p.manager === manager).sort((a, b) => b.value - a.value)
      const row = habits.rows.find((r) => r.manager === manager)
      return [
        manager,
        {
          mvps,
          bestPicks: mine.slice(0, n),
          worstPicks: mine.slice(-n).reverse(),
          habits: row ? { columns: habits.columns, values: row.values, average: habits.average } : null,
        },
      ]
    })
  )
}
