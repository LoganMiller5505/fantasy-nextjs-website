import type { Side } from "@/app/statistics/_lib/stats"
import type { Ladder, Matchup, Phase } from "./types"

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

// Short factual lines for the "stakes" concepts, filled in from the data. These templates are the only
// ones: nothing here is written freehand, and nothing is in Andy Schefter's voice.
export function storylines(input: {
  matchups: Matchup[]
  sides: Side[]
  year: number
  champions: Record<number, string>
  ladder: Ladder
  phase: Phase
}): string[] {
  const { matchups, sides, year, champions, ladder, phase } = input
  const contests = matchups.filter((g) => g.kind !== "third")
  const alive = contests.flatMap((g) => [g.a.manager, g.b.manager]).filter((m): m is string => m != null)
  const titled = new Set(Object.values(champions))
  const lines: string[] = []

  // Title-chase lines only once the matchups are real (not clinching week's projection)
  if (phase.kind === "round") for (const m of alive) if (champions[year - 1] === m) lines.push(`${m} is going for back-to-back titles`)
  if (phase.kind === "round" && phase.round >= 2)
    for (const m of alive) if (!titled.has(m)) lines.push(`${m} is chasing a first title`)

  for (const g of contests) {
    const [a, b] = [g.a.manager, g.b.manager]
    if (!a || !b) continue
    const h = headToHead(sides, a, b, year)
    if (h.last && h.last.year === year) lines.push(`${a} and ${b} met in Week ${h.last.week}: ${h.last.winner} won by ${h.last.margin}`)
  }
  for (const g of contests) {
    const [a, b] = [g.a.manager, g.b.manager]
    if (!a || !b) continue
    const [w, l] = headToHead(sides, a, b, year).allTime
    if (w + l >= 3 && w !== l) lines.push(w > l ? `${a} leads the all-time series ${w}-${l}` : `${b} leads the all-time series ${l}-${w}`)
  }

  // Going into the last bowl week, both teams in the 5 v 6 game are one loss from last place
  const lastWeek = ladder.weeks.at(-1)
  if (lastWeek?.status === "next" && lastWeek.games[2]) {
    for (const s of [lastWeek.games[2].a, lastWeek.games[2].b]) lines.push(`${s.manager} is one loss from last place`)
  }
  return lines
}
