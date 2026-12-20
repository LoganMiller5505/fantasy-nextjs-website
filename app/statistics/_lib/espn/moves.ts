// Roster moves after the draft: where the points came from, trades, and the waiver wire

import type { Espn, RosterSpot } from "@/lib/espn"
import { inScope, mean, pts, type Origin, type RosterBase } from "./base"
import { groupBy, round, sum, type Scope } from "../stats"

export function pointSources(base: RosterBase, scope: Scope) {
  return [...groupBy(base.starts.filter(inScope(scope)), (s) => s.manager)]
    .map(([manager, mine]) => {
      const total = sum(mine.map(pts)) || 1
      const share = (o: Origin) => round((100 * sum(mine.filter((s) => base.origin(s) === o).map(pts))) / total, 1)
      return { manager, Draft: share("Draft"), Trade: share("Trade"), Pickup: share("Pickup") }
    })
    .sort((a, b) => b.Draft - a.Draft)
}

export type MovePlayer = { name: string; position: string; points: number }

export type TradeSide = {
  manager: string
  received: (MovePlayer & { got: number })[]
  gave: string[]
  points: number // the new players' points in this manager's lineup
  got: number // their points while on this manager's roster, started or not
  margin: number // points less what the other side's new players scored for them
}
// pending: accepted but still in the league's review period, so nothing has scored for either side yet
export type TradeRow = { id: string; year: number; week: string; pending: boolean; sides: TradeSide[]; winner: string | null }

// Every executed trade, and what each side's new players scored for it for the rest of the
// season, playoffs included. Trades still in review are listed too, flagged pending.
export function tradeLedger(espn: Espn, base: RosterBase, scope: Scope): TradeRow[] {
  return espn.trades
    .filter(inScope(scope))
    .map((t) => {
      const after = (spots: RosterSpot[], manager: string, id: number) =>
        spots.filter((s) => s.year === t.year && s.manager === manager && s.player_id === id && s.period >= t.period)
      const sides = [...groupBy(t.items, (i) => i.to)].map(([manager, items]) => {
        const received = items.map((i) => ({
          name: base.name(i.player_id),
          position: base.position(i.player_id),
          points: round(sum(after(base.allStarts, manager, i.player_id).map(pts)), 1),
          got: round(sum(after(base.rostered, manager, i.player_id).map(pts)), 1),
        }))
        return {
          manager,
          received,
          gave: t.items.filter((i) => i.from === manager).map((i) => base.name(i.player_id)),
          points: round(sum(received.map((r) => r.points)), 1),
          got: round(sum(received.map((r) => r.got)), 1),
          margin: 0,
        }
      })
      // Against the other side, or the average of the others in a three-way deal
      for (const s of sides) s.margin = round(s.points - mean(sides.filter((o) => o !== s).map((o) => o.points)), 1)
      const [top, next] = [...sides].sort((a, b) => b.points - a.points)
      const winner = !t.pending && next && top.points > next.points ? top.manager : null
      return { id: t.id, year: t.year, week: base.week(t.year, t.period), pending: t.pending, sides, winner }
    })
    .sort((a, b) => b.year - a.year || b.week.localeCompare(a.week, undefined, { numeric: true }))
}

export type TradeSideRow = Omit<TradeSide, "received"> & { year: number; week: string; partners: string[]; received: string[] }

// Trades that went through; ones still in review have nothing to judge yet
const done = (ledger: TradeRow[]) => ledger.filter((t) => !t.pending)

// The best and worst ends of trades: the winning sides, biggest margin first, and the losing ones
export function tradeExtremes(ledger: TradeRow[], n = 10) {
  const rows: TradeSideRow[] = done(ledger).flatMap((t) =>
    t.sides.map((s) => ({
      ...s,
      year: t.year,
      week: t.week,
      partners: t.sides.filter((o) => o !== s).map((o) => o.manager),
      received: s.received.map((r) => r.name),
    }))
  )
  return {
    best: rows.filter((r) => r.margin > 0).sort((a, b) => b.margin - a.margin).slice(0, n),
    worst: rows.filter((r) => r.margin < 0).sort((a, b) => a.margin - b.margin).slice(0, n),
  }
}

// Each manager's trades won and lost, by lineup points, and the net
export function tradeRecords(ledger: TradeRow[]) {
  const sides = done(ledger).flatMap((t) => t.sides)
  return [...groupBy(sides, (s) => s.manager)]
    .map(([manager, mine]) => ({
      manager,
      trades: mine.length,
      won: mine.filter((s) => s.margin > 0).length,
      lost: mine.filter((s) => s.margin < 0).length,
      net: round(sum(mine.map((s) => s.margin)), 1),
    }))
    .sort((a, b) => b.net - a.net)
}

// Players more than one team claimed in the same week, and who got them. Claims still pending
// when a season ended, and cancelled ones, are left out.
export function contestedPlayers(espn: Espn, base: RosterBase, scope: Scope, n = 10) {
  const claims = espn.waivers.filter(inScope(scope)).filter((c) => c.status !== "PENDING" && c.status !== "CANCELED" && c.player_id != null)
  return [...groupBy(claims, (c) => `${c.year}|${c.period}|${c.player_id}`).values()]
    .map((cs) => ({
      year: cs[0].year,
      week: base.week(cs[0].year, cs[0].period),
      name: base.name(cs[0].player_id!),
      claimants: [...new Set(cs.map((c) => c.manager))],
      winner: cs.find((c) => c.status === "EXECUTED")?.manager ?? null,
    }))
    .filter((c) => c.claimants.length > 1)
    .sort((a, b) => b.claimants.length - a.claimants.length || b.year - a.year || b.week.localeCompare(a.week, undefined, { numeric: true }))
    .slice(0, n)
}

// Players who passed through the most rosters in one season, in the order they moved
export function travelers(base: RosterBase, scope: Scope, n = 10) {
  return [...groupBy(base.rostered.filter(inScope(scope)), (s) => `${s.year}|${s.player_id}`).values()]
    .map((spots) => {
      const order = [...spots].sort((a, b) => a.period - b.period)
      const managers = order.map((s) => s.manager).filter((m, i, all) => i === 0 || all[i - 1] !== m)
      return { year: spots[0].year, name: base.name(spots[0].player_id), position: base.position(spots[0].player_id), managers, teams: new Set(managers).size }
    })
    .filter((t) => t.teams > 2)
    .sort((a, b) => b.teams - a.teams || b.managers.length - a.managers.length)
    .slice(0, n)
}
