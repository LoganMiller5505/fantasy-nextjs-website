// Stats from the NFL games behind each lineup: QB stacks, and each manager's favourite NFL team.
// Regular-season weeks ESPN has closed, like the other lineup stats.

import type { RosterSpot } from "@/lib/espn"
import { inScope, mean, pts, type RosterBase } from "./base"
import { groupBy, round, sum, type Scope } from "../stats"

export type StackRow = { player: string; Weeks: number; Stacked: number; "Stack pts": number; "Pts stacked": number; "Pts otherwise": number }
export type Stack = { year: number; week: string; manager: string; team: string; qb: string; catchers: string[]; points: number }

// A stack: a QB started with a WR or TE from the same NFL team that week
export function stacks(base: RosterBase, scope: Scope, n = 10) {
  const weeks = [...groupBy(base.starts.filter(inScope(scope)), (s) => `${s.year}|${s.period}|${s.manager}`).values()].map((spots) => {
    const found: Stack[] = spots
      .filter((s) => base.position(s.player_id) === "QB" && s.pro_team)
      .flatMap((qb) => {
        const catchers = spots.filter((s) => s !== qb && s.pro_team === qb.pro_team && ["WR", "TE"].includes(base.position(s.player_id)))
        if (!catchers.length) return []
        return [
          {
            year: qb.year,
            week: base.week(qb.year, qb.period),
            manager: qb.manager,
            team: qb.pro_team!,
            qb: base.name(qb.player_id),
            catchers: catchers.map((c) => base.name(c.player_id)),
            points: round(pts(qb) + sum(catchers.map(pts)), 1),
          },
        ]
      })
    return { manager: spots[0].manager, total: sum(spots.map(pts)), found }
  })
  const rows: StackRow[] = [...groupBy(weeks, (w) => w.manager)]
    .map(([player, mine]) => {
      const stacked = mine.filter((w) => w.found.length)
      const other = mine.filter((w) => !w.found.length)
      return {
        player,
        Weeks: mine.length,
        Stacked: stacked.length,
        "Stack pts": round(mean(stacked.map((w) => sum(w.found.map((f) => f.points)))), 1),
        "Pts stacked": round(mean(stacked.map((w) => w.total)), 1),
        "Pts otherwise": round(mean(other.map((w) => w.total)), 1),
      }
    })
    .sort((a, b) => b.Stacked - a.Stacked)
  const best = weeks
    .flatMap((w) => w.found)
    .sort((a, b) => b.points - a.points)
    .slice(0, n)
  return { rows, best }
}

export type FandomRow = { manager: string; team: string; share: number; points: number; starts: number; runnerUp: string | null; teams: number }

// Each manager's most-started NFL team, by points from its players in their lineup
export function fandom(base: RosterBase, scope: Scope): FandomRow[] {
  return [...groupBy(base.starts.filter(inScope(scope)).filter((s) => s.pro_team), (s) => s.manager)]
    .map(([manager, mine]) => {
      const total = sum(mine.map(pts)) || 1
      const teams = [...groupBy(mine, (s) => s.pro_team!)]
        .map(([team, spots]: [string, RosterSpot[]]) => ({ team, points: sum(spots.map(pts)), starts: spots.length }))
        .sort((a, b) => b.points - a.points)
      return {
        manager,
        team: teams[0].team,
        share: round((100 * teams[0].points) / total, 1),
        points: round(teams[0].points, 1),
        starts: teams[0].starts,
        runnerUp: teams[1]?.team ?? null,
        teams: teams.length,
      }
    })
    .sort((a, b) => b.share - a.share)
}
