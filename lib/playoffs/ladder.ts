import type { Week } from "@/lib/league"
import type { Side } from "@/app/statistics/_lib/stats"
import { playedPairs } from "./pairs"
import type { Ladder, LadderWeek, Matchup, Rung, Seed, Slot } from "./types"

// The toilet bowl: seeds 7–12 on a ladder where a win moves you up and a loss moves you down.
// Each week the six are ranked by bowl wins, then total bowl points, then seed (before any bowl
// game it's seed alone), and paired 1 v 2, 3 v 4, 5 v 6. The loser of the last week's 5 v 6 game
// finishes last. Matches every 2025 game (ladder.test.ts). A week's pairings are known as soon as
// the week before it is scored, so the next week is always exact. A played week's games are read
// from its rows (playedPairs), so they win over the rule if the two ever disagree.
export function buildLadder(seeds: Seed[], playoffSides: Side[], playoffWeeks: Week[]): Ladder {
  const weeks = [...playoffWeeks].sort((a, b) => a.week_no - b.week_no)
  const bowl = seeds.slice(6, 12)
  const side = new Map(playoffSides.map((s) => [`${s.week_no}|${s.manager}|${s.opponent}`, s]))
  const tally = new Map(bowl.map((s) => [s.manager, { wins: 0, losses: 0, points: 0 }]))

  const rank = (previous: Rung[] | null): Rung[] => {
    const before = new Map(previous?.map((r) => [r.manager, r.position]))
    return [...bowl]
      .sort((a, b) => {
        const x = tally.get(a.manager)!
        const y = tally.get(b.manager)!
        return y.wins - x.wins || y.points - x.points || a.seed - b.seed
      })
      .map((s, i) => {
        const t = tally.get(s.manager)!
        const was = before.get(s.manager)
        const move = was == null || was === i + 1 ? null : was > i + 1 ? "up" : "down"
        return { position: i + 1, manager: s.manager, seed: s.seed, wins: t.wins, losses: t.losses, points: Math.round(t.points * 100) / 100, move }
      })
  }
  const slot = (r: Rung, week: number, opponent: string): Slot => {
    const s = side.get(`${week}|${r.manager}|${opponent}`)
    return { manager: r.manager, seed: r.seed, points: s?.pf ?? null, won: s?.win ?? null }
  }
  const rung = (order: Rung[], manager: string) => order.find((r) => r.manager === manager)!

  const out: LadderWeek[] = []
  let previous: Rung[] | null = null
  let open = true // every week so far has been played
  for (const w of weeks) {
    if (!open) {
      out.push({ week: w.week_no, status: "later", order: [], games: [] })
      continue
    }
    const order = rank(previous)
    const rule = [0, 2, 4].map((i): [string, string] => [order[i].manager, order[i + 1].manager])
    const pairs = playedPairs(rule.flat(), w.week_no, playoffSides, rule) ?? rule
    const games: Matchup[] = pairs.map(([a, b]) => ({
      kind: "round",
      a: slot(rung(order, a), w.week_no, b),
      b: slot(rung(order, b), w.week_no, a),
    }))
    const played = games.every((g) => g.a.won != null && g.b.won != null)
    out.push({ week: w.week_no, status: played ? "played" : "next", order, games })
    if (played) {
      for (const g of games) {
        for (const s of [g.a, g.b]) {
          const t = tally.get(s.manager!)!
          if (s.won) t.wins++
          else t.losses++
          t.points += s.points!
        }
      }
      previous = order
    } else {
      open = false
    }
  }

  const last = out.at(-1)
  const final = last?.status === "played" ? last.games[2] : null
  const lastPlace = final ? (final.a.won ? final.b.manager : final.a.manager) : null
  // Safe from last place: everyone outside the last week's 5 v 6 game once it's set. Before that
  // nobody is: after week 15 a loss can leave four teams at 1-1, ranked by points not yet scored.
  const bottom = last && last.status !== "later" ? last.games[2] : null
  const safe = lastPlace
    ? bowl.map((s) => s.manager).filter((m) => m !== lastPlace)
    : bottom
      ? bowl.map((s) => s.manager).filter((m) => m !== bottom.a.manager && m !== bottom.b.manager)
      : []
  return { weeks: out, standing: rank(previous), lastPlace, safe }
}
