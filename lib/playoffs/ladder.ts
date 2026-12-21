import type { Week } from "@/lib/league"
import type { Side } from "@/app/statistics/_lib/stats"
import { decidedLookup, playedPairs, type Decided } from "./pairs"
import type { Ladder, LadderWeek, Matchup, Rung, Seed, Slot } from "./types"

// The loser's bracket: seeds 7–12 on a ladder where a win moves you up and a loss moves you down.
// Each week the six play in order 1 v 2, 3 v 4, 5 v 6 (week 15 is by seed: 7 v 8, 9 v 10, 11 v 12).
// The next week's order is the three winners, top game first, then the three losers, top game first.
// Points never matter. So the top game's loser drops to the middle game, the bottom game's winner
// climbs to it, and the loser of the last week's bottom game finishes last (the last week's three
// games decide 7th-8th, 9th-10th and 11th-12th; the bottom one is the toilet bowl). Matches every 2025 game
// (ladder.test.ts). A played week's games are read from its rows (playedPairs), so they win over the
// rule if the two ever disagree.
//
// `decided` are games of the week being played that ESPN has settled before the week is final
// (live.ts). Their teams move right away: the next week fills in position by position (an unsettled
// game's two places are feeds, "Winner of A v B" and "Loser of A v B"), and so do the standing, who's
// safe and last place. A week counts as played only once its rows exist.
export function buildLadder(seeds: Seed[], playoffSides: Side[], playoffWeeks: Week[], decided: Decided[] = []): Ladder {
  const weeks = [...playoffWeeks].sort((a, b) => a.week_no - b.week_no)
  const bowl = seeds.slice(6, 12)
  const seedOf = new Map(bowl.map((s) => [s.manager, s.seed]))
  const side = new Map(playoffSides.map((s) => [`${s.week_no}|${s.manager}|${s.opponent}`, s]))
  const early = decidedLookup(decided)
  const tally = new Map(bowl.map((s) => [s.manager, { wins: 0, losses: 0, points: 0 }]))

  const rungs = (order: Pick[], before: string[] | null): Rung[] =>
    order.map((pick, i) => {
      if (typeof pick !== "string") return { position: i + 1, manager: null, seed: null, wins: 0, losses: 0, points: 0, move: null, feed: pick.feed }
      const t = tally.get(pick)!
      const was = before ? before.indexOf(pick) + 1 : null
      const move = was == null || was === i + 1 ? null : was > i + 1 ? "up" : "down"
      return { position: i + 1, manager: pick, seed: seedOf.get(pick)!, wins: t.wins, losses: t.losses, points: Math.round(t.points * 100) / 100, move }
    })
  const slot = (pick: Pick, week: number, opponent: Pick): Slot => {
    if (typeof pick !== "string") return { manager: null, seed: null, points: null, won: null, feed: pick.feed }
    const s = typeof opponent === "string" ? side.get(`${week}|${pick}|${opponent}`) : undefined
    const w = !s && typeof opponent === "string" ? early(week, pick, opponent) : null
    return { manager: pick, seed: seedOf.get(pick)!, points: s?.pf ?? null, won: s?.win ?? (w ? w === pick : null) }
  }
  const settled = (g: Matchup) => g.a.won != null && g.b.won != null
  const winner = (g: Matchup) => (g.a.won ? g.a.manager! : g.b.manager!)
  const loser = (g: Matchup) => (g.a.won ? g.b.manager! : g.a.manager!)

  const out: LadderWeek[] = []
  let order: Pick[] = bowl.map((s) => s.manager)
  let before: string[] | null = null
  let placed: Pick[] | null = null // the last week's placings, once any of its games is settled
  for (const [k, w] of weeks.entries()) {
    const current = !out.some((x) => x.status === "next")
    if (!order.every((p) => typeof p === "string")) {
      // Only part of this week is known yet: its known teams, and feeds for the rest. Nothing past it.
      const games: Matchup[] = [0, 2, 4].map((i) => ({ kind: "round", a: slot(order[i], w.week_no, order[i + 1]), b: slot(order[i + 1], w.week_no, order[i]) }))
      out.push({ week: w.week_no, status: current ? "next" : "later", order: rungs(order, before), games })
      break
    }
    const names = order as string[]
    const rule = [0, 2, 4].map((i): [string, string] => [names[i], names[i + 1]])
    const pairs = playedPairs(rule.flat(), w.week_no, playoffSides, rule) ?? rule
    const games: Matchup[] = pairs.map(([a, b]) => ({ kind: "round", a: slot(a, w.week_no, b), b: slot(b, w.week_no, a) }))
    const played = games.every((g) => g.a.points != null && g.b.points != null)
    // The rungs as the games are drawn, so a played week that broke the rule still lines up
    const drawn = pairs.flat()
    out.push({ week: w.week_no, status: played ? "played" : current ? "next" : "later", order: rungs(drawn, before), games })
    if (!games.some(settled)) break
    for (const g of games.filter(settled)) {
      for (const s of [g.a, g.b]) {
        const t = tally.get(s.manager!)!
        if (s.won) t.wins++
        else t.losses++
        t.points += s.points ?? 0
      }
    }
    before = drawn
    // Next week: the three winners, top game first, then the three losers
    const vs = (g: Matchup) => `${g.a.manager} v ${g.b.manager}`
    order = [
      ...games.map((g) => (settled(g) ? winner(g) : { feed: `Winner of ${vs(g)}` })),
      ...games.map((g) => (settled(g) ? loser(g) : { feed: `Loser of ${vs(g)}` })),
    ]
    // The last week's games are placement games: winner above loser, each game's two places its own
    if (k === weeks.length - 1) placed = games.flatMap((g) => (settled(g) ? [winner(g), loser(g)] : [g.a.manager!, g.b.manager!]))
  }
  // Weeks after the ones that can be paired yet
  for (const w of weeks.slice(out.length)) out.push({ week: w.week_no, status: "later", order: [], games: [] })

  const last = out.at(-1)
  const bottom = last?.games[2]
  const lastPlace = placed && bottom && settled(bottom) ? loser(bottom) : null
  const reach = lastPlace ? new Set<string>() : canStillFinishLast(out)
  const safe = bowl.map((s) => s.manager).filter((m) => (lastPlace ? m !== lastPlace : !reach.has(m)))
  // Until the last week's games are settled, the standing is the order going into the next week
  return { weeks: out, standing: rungs(placed ?? order, before), lastPlace, safe }
}

// A team on a rung, or a place whose team isn't known yet
type Pick = string | { feed: string }

// Everyone who can still finish last: from the first week not yet played, with its settled games' results
// fixed, try every result of every other game left
function canStillFinishLast(weeks: LadderWeek[]): Set<string> {
  const i = weeks.findIndex((w) => w.status !== "played")
  if (i === -1) return new Set()
  const games = weeks[i].games.map((g) => ({
    order: [g.a.manager!, g.b.manager!] as [string, string],
    fixed: g.a.won == null ? null : g.a.won ? g.a.manager! : g.b.manager!,
  }))
  return canFinishLast(games.flatMap((g) => g.order), weeks.length - i, games.map((g) => g.fixed))
}

// Everyone who can still finish last, given the order going into the next unplayed week, how many weeks
// are left and the winners already settled in that week's games (null where not): try every result of
// every remaining game (at most 8 per week).
function canFinishLast(order: string[], weeksLeft: number, fixed: (string | null)[] = [null, null, null]): Set<string> {
  // Each game's possible [winner, loser]
  const results = [0, 1, 2].map((i): [string, string][] => {
    const [a, b] = [order[2 * i], order[2 * i + 1]]
    const f = fixed[i]
    return f ? [[f, f === a ? b : a]] : [[a, b], [b, a]]
  })
  if (weeksLeft === 1) return new Set(results[2].map(([, l]) => l))
  const out = new Set<string>()
  for (const x of results[0])
    for (const y of results[1])
      for (const z of results[2]) for (const m of canFinishLast([x[0], y[0], z[0], x[1], y[1], z[1]], weeksLeft - 1)) out.add(m)
  return out
}
