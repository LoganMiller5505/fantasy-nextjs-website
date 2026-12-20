import type { RosterSpot, Trade } from './espn'

// ESPN keeps listing some accepted trades as PENDING after their review period has ended and the
// players have moved (2026 week 13). The rosters settle it: a pending trade has gone through once one
// of its players is on his new team in a later NFL week than the trade's.
export function settleTrades(trades: Trade[], roster: RosterSpot[]): Trade[] {
  const lastWeek = new Map<string, number>()
  for (const s of roster) {
    const key = `${s.year}|${s.manager}|${s.player_id}`
    lastWeek.set(key, Math.max(lastWeek.get(key) ?? 0, s.period))
  }
  const moved = (t: Trade) => t.items.some((i) => (lastWeek.get(`${t.year}|${i.to}|${i.player_id}`) ?? 0) > t.period)
  return trades.map((t) => (t.pending && moved(t) ? { ...t, pending: false } : t))
}
