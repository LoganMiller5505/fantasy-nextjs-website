import type { Week } from "@/lib/league"
import type { Side } from "@/app/statistics/_lib/stats"
import { playedPairs } from "./pairs"
import type { Ladder, LadderWeek, Matchup, Rung, Seed, Slot } from "./types"

// The loser's bracket: seeds 7–12 on a ladder where a win moves you up and a loss moves you down.
// Each week the six play in order 1 v 2, 3 v 4, 5 v 6 (week 15 is by seed: 7 v 8, 9 v 10, 11 v 12).
// The next week's order is the three winners, top game first, then the three losers, top game first.
// Points never matter. So the top game's loser drops to the middle game, the bottom game's winner
// climbs to it, and the loser of the last week's bottom game finishes last (the last week's three
// games decide 7th-8th, 9th-10th and 11th-12th; the bottom one is the toilet bowl). Matches every 2025 game
// (ladder.test.ts). A played week's games are read from its rows (playedPairs), so they win over the
// rule if the two ever disagree.
export function buildLadder(seeds: Seed[], playoffSides: Side[], playoffWeeks: Week[]): Ladder {
  const weeks = [...playoffWeeks].sort((a, b) => a.week_no - b.week_no)
  const bowl = seeds.slice(6, 12)
  const seedOf = new Map(bowl.map((s) => [s.manager, s.seed]))
  const side = new Map(playoffSides.map((s) => [`${s.week_no}|${s.manager}|${s.opponent}`, s]))
  const tally = new Map(bowl.map((s) => [s.manager, { wins: 0, losses: 0, points: 0 }]))

  const rungs = (order: string[], before: string[] | null): Rung[] =>
    order.map((manager, i) => {
      const t = tally.get(manager)!
      const was = before ? before.indexOf(manager) + 1 : null
      const move = was == null || was === i + 1 ? null : was > i + 1 ? "up" : "down"
      return { position: i + 1, manager, seed: seedOf.get(manager)!, wins: t.wins, losses: t.losses, points: Math.round(t.points * 100) / 100, move }
    })
  const slot = (manager: string, week: number, opponent: string): Slot => {
    const s = side.get(`${week}|${manager}|${opponent}`)
    return { manager, seed: seedOf.get(manager)!, points: s?.pf ?? null, won: s?.win ?? null }
  }

  const out: LadderWeek[] = []
  let order = bowl.map((s) => s.manager)
  let before: string[] | null = null
  for (const w of weeks) {
    const rule = [0, 2, 4].map((i): [string, string] => [order[i], order[i + 1]])
    const pairs = playedPairs(rule.flat(), w.week_no, playoffSides, rule) ?? rule
    const games: Matchup[] = pairs.map(([a, b]) => ({ kind: "round", a: slot(a, w.week_no, b), b: slot(b, w.week_no, a) }))
    const played = games.every((g) => g.a.won != null && g.b.won != null)
    // The rungs as the games are drawn, so a played week that broke the rule still lines up
    const drawn = pairs.flat()
    out.push({ week: w.week_no, status: played ? "played" : "next", order: rungs(drawn, before), games })
    if (!played) break
    for (const g of games) {
      for (const s of [g.a, g.b]) {
        const t = tally.get(s.manager!)!
        if (s.won) t.wins++
        else t.losses++
        t.points += s.points!
      }
    }
    before = drawn
    order = [...games.map((g) => (g.a.won ? g.a : g.b).manager!), ...games.map((g) => (g.a.won ? g.b : g.a).manager!)]
  }
  // Weeks after the next one can't be paired yet
  for (const w of weeks.slice(out.length)) out.push({ week: w.week_no, status: "later", order: [], games: [] })

  const final = out.at(-1)?.status === "played" ? out.at(-1)!.games[2] : null
  const lastPlace = final ? (final.a.won ? final.b.manager : final.a.manager) : null
  const left = out.filter((w) => w.status !== "played").length
  const reach = left ? canFinishLast(order, left) : new Set<string>()
  const safe = bowl.map((s) => s.manager).filter((m) => (lastPlace ? m !== lastPlace : !reach.has(m)))
  // Once it's over, the last week's games were placement games: the top game for 7th and 8th, the
  // middle for 9th and 10th, the bottom for 11th and 12th. Until then, the standing is the order going
  // into the next week.
  const placed = final ? out.at(-1)!.games.flatMap((g) => (g.a.won ? [g.a, g.b] : [g.b, g.a]).map((s) => s.manager!)) : order
  return { weeks: out, standing: rungs(placed, before), lastPlace, safe }
}

// Everyone who can still finish last, given the order going into the next unplayed week and how many
// weeks are left: try every result of every remaining game (at most 8 per week).
function canFinishLast(order: string[], weeksLeft: number): Set<string> {
  if (weeksLeft === 1) return new Set([order[4], order[5]])
  const out = new Set<string>()
  for (let results = 0; results < 8; results++) {
    const games = [0, 1, 2].map((i) => ((results >> i) & 1 ? [order[2 * i], order[2 * i + 1]] : [order[2 * i + 1], order[2 * i]]))
    for (const m of canFinishLast([...games.map((g) => g[0]), ...games.map((g) => g[1])], weeksLeft - 1)) out.add(m)
  }
  return out
}
