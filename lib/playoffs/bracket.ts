import type { Week } from "@/lib/league"
import type { Side } from "@/app/statistics/_lib/stats"
import { decidedLookup, playedPairs, type Decided } from "./pairs"
import type { Bracket, BracketRound, Matchup, RoundStatus, Seed, Slot } from "./types"

// The championship bracket, worked out from the league's rules rather than read from the games:
// a playoff game's row only reaches the DB with its score, and from round 2 on every team plays
// every week (placement games), so the rows alone can't say which games are the bracket.
//
// Six teams, seeds 1 and 2 on byes. Round 1 is 3 v 6 and 4 v 5. Round 2 is re-seeded: the 1 seed
// plays the lowest seed left, the 2 seed the other. Round 3 is the title game between the semifinal
// winners and a 3rd-place game between the semifinal losers. Scores are attached from the sides, and
// once a round's rows exist its games are read from them (playedPairs), so they win over the rules.
//
// `decided` are games of the round being played that ESPN has settled before the week is final
// (live.ts). Their winners move on right away: the game keeps no points (the live score shows) but
// has its result, and the next round fills in as far as the settled games allow. A round counts as
// played only once its rows exist, so the live round stays the current one until then.
export function buildBracket(seeds: Seed[], playoffSides: Side[], playoffWeeks: Week[], decided: Decided[] = []): Bracket {
  const weeks = [...playoffWeeks].sort((a, b) => a.week_no - b.week_no)
  const seedOf = new Map(seeds.map((s) => [s.manager, s.seed]))
  const top = seeds.slice(0, 6).map((s) => s.manager)
  const side = new Map(playoffSides.map((s) => [`${s.week_no}|${s.manager}|${s.opponent}`, s]))

  const early = decidedLookup(decided)
  const known = (manager: string, week: number, opponent: string | null): Slot => {
    const s = opponent ? side.get(`${week}|${manager}|${opponent}`) : undefined
    const w = !s && opponent ? early(week, manager, opponent) : null
    return { manager, seed: seedOf.get(manager) ?? null, points: s?.pf ?? null, won: s?.win ?? (w ? w === manager : null) }
  }
  const tbd = (feed: string): Slot => ({ manager: null, seed: null, points: null, won: null, feed })
  // A game between two known teams, better seed first, or with feeds for the unknown sides
  const game = (week: number, kind: Matchup["kind"], a: string | Slot, b: string | Slot): Matchup => {
    if (typeof a === "string" && typeof b === "string") {
      const [x, y] = [a, b].sort((m, n) => seedOf.get(m)! - seedOf.get(n)!)
      return { kind, a: known(x, week, y), b: known(y, week, x) }
    }
    return { kind, a: typeof a === "string" ? known(a, week, null) : a, b: typeof b === "string" ? known(b, week, null) : b }
  }
  // Settled: the result is known, from its row or decided early. Played: its row (and points) exist.
  const settled = (g: Matchup) => g.a.won != null && g.b.won != null
  const played = (games: Matchup[]) => games.every((g) => g.a.points != null && g.b.points != null)
  const winner = (g: Matchup) => (g.a.won ? g.a.manager! : g.b.manager!)
  const loser = (g: Matchup) => (g.a.won ? g.b.manager! : g.a.manager!)
  const bySeed = (ms: string[]) => [...ms].sort((m, n) => seedOf.get(m)! - seedOf.get(n)!)

  const [w1, w2, w3] = weeks.map((w) => w.week_no)
  const [s1, s2, s3, s4, s5, s6] = top
  // A round's two games: as played if its rows exist, otherwise as the rules pair them
  const pairsFor = (week: number, rule: [string, string][]) => playedPairs(rule.flat(), week, playoffSides, rule) ?? rule

  const r1 = pairsFor(w1, [[s3, s6], [s4, s5]]).map(([a, b]) => game(w1, "round", a, b))
  const r1Settled = r1.every(settled)

  let r2: Matchup[]
  if (r1Settled) {
    const alive = bySeed([s1, s2, ...r1.map(winner)])
    r2 = pairsFor(w2, [[alive[0], alive[3]], [alive[1], alive[2]]]).map(([a, b]) => game(w2, "round", a, b))
  } else {
    // Try every way Round 1's unsettled games can still go. A semifinal opponent who comes out the same
    // every time is known; otherwise it's a feed, naming the game when it's that game's winner.
    const outcomes = r1.reduce<string[][]>(
      (acc, g) => acc.flatMap((ws) => (settled(g) ? [winner(g)] : [g.a.manager!, g.b.manager!]).map((w) => [...ws, w])),
      [[]]
    )
    const opponents = outcomes.map((ws) => {
      const alive = bySeed([s1, s2, ...ws])
      return [alive[3], alive[2]]
    })
    const opponent = (i: number, feed: string): string | Slot => {
      const options = new Set(opponents.map((o) => o[i]))
      if (options.size === 1) return [...options][0]
      const from = r1.find((g) => !settled(g) && options.size === 2 && options.has(g.a.manager!) && options.has(g.b.manager!))
      return tbd(from ? `Winner of ${from.a.seed} v ${from.b.seed}` : feed)
    }
    r2 = [game(w2, "round", s1, opponent(0, "Lowest remaining seed")), game(w2, "round", s2, opponent(1, "Highest remaining seed"))]
  }
  const r2Settled = r1Settled && r2.every(settled)

  // Each settled semifinal sends its winner to the title game and its loser to the 3rd-place game
  const fromSemi = (g: Matchup, won: boolean): string | Slot =>
    r1Settled && settled(g) ? (won ? winner(g) : loser(g)) : tbd(won ? "Semifinal winner" : "Semifinal loser")
  const r3 = r2Settled
    ? pairsFor(w3, [[winner(r2[0]), winner(r2[1])], [loser(r2[0]), loser(r2[1])]]).map(([a, b], i) =>
        game(w3, i === 0 ? "title" : "third", a, b)
      )
    : [
        game(w3, "title", fromSemi(r2[0], true), fromSemi(r2[1], true)),
        game(w3, "third", fromSemi(r2[0], false), fromSemi(r2[1], false)),
      ]

  const r1Done = played(r1)
  const r2Done = r1Done && played(r2)
  const r3Done = r2Done && played(r3)
  const done = [r1Done, r2Done, r3Done]
  const status = (i: number): RoundStatus => (done[i] ? "played" : done.slice(0, i).every(Boolean) ? "next" : "later")
  const byes = [known(s1, w1, null), known(s2, w1, null)]
  const rounds: BracketRound[] = [r1, r2, r3].map((games, i) => ({
    round: (i + 1) as 1 | 2 | 3,
    week: weeks[i].week_no,
    label: weeks[i].label,
    status: status(i),
    games,
    byes: i === 0 ? byes : [],
  }))

  // Who's out, and the places, follow the settled games, so they move as soon as a game is decided
  const outIn: Bracket["outIn"] = {}
  for (const g of r1) if (settled(g)) outIn[loser(g)] = 1
  if (r1Settled) for (const g of r2) if (settled(g)) outIn[loser(g)] = 2
  const [title, third] = r3
  const titleSettled = r2Settled && settled(title)
  if (titleSettled) outIn[loser(title)] = 3

  return {
    rounds,
    champion: titleSettled ? winner(title) : null,
    runnerUp: titleSettled ? loser(title) : null,
    third: r2Settled && settled(third) ? winner(third) : null,
    outIn,
  }
}
