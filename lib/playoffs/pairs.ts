import type { Side } from "@/app/statistics/_lib/stats"

type Pair = [string, string]

// The games `teams` actually played against each other in `week`, read from the sides' opponents,
// ordered to follow the rule's pairs (each team in rule order takes the next game it's in). The rules
// predict a week's games before it's played; once its rows exist they are the truth, so a rule that
// doesn't match the league never leaves a played round looking unplayed. Null when the week has no
// complete set of games among `teams`, and the caller keeps the rule's pairs.
export function playedPairs(teams: string[], week: number, sides: Side[], rule: Pair[]): Pair[] | null {
  const opponent = new Map(sides.filter((s) => s.week_no === week).map((s) => [s.manager, s.opponent]))
  const among = new Set(teams)
  if (!teams.every((t) => among.has(opponent.get(t)!) && opponent.get(opponent.get(t)!) === t)) return null

  const used = new Set<string>()
  const pairs: Pair[] = []
  for (const t of rule.flat()) {
    if (used.has(t)) continue
    const o = opponent.get(t)!
    used.add(t).add(o)
    pairs.push([t, o])
  }
  if (process.env.NODE_ENV === "development" && pairs.some(([a, b], i) => new Set([a, b, ...rule[i]]).size > 2))
    console.warn(`Week ${week} games differ from the playoff rules`, { rule, played: pairs })
  return pairs
}
