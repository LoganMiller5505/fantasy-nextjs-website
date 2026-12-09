import type { Side } from "@/app/statistics/_lib/stats"

const oneDecimal = (x: number) => Math.round(x * 10) / 10

// How a and b have done against each other: wins-losses for a this season and all time, and their
// most recent meeting (any season, playoffs included)
export function headToHead(sides: Side[], a: string, b: string, year: number) {
  const meetings = sides.filter((s) => s.manager === a && s.opponent === b)
  const record = (ss: Side[]): [number, number] => [ss.filter((s) => s.win).length, ss.filter((s) => !s.win).length]
  const latest = meetings.reduce<Side | null>(
    (best, s) => (!best || s.year > best.year || (s.year === best.year && s.week_no > best.week_no) ? s : best),
    null
  )
  return {
    season: record(meetings.filter((s) => s.year === year)),
    allTime: record(meetings),
    last: latest
      ? { year: latest.year, week: latest.week_no, winner: latest.win ? a : b, margin: oneDecimal(Math.abs(latest.pf - latest.pa)) }
      : null,
  }
}
