import type { Week } from "@/lib/league"
import type { Side } from "@/app/statistics/_lib/stats"
import type { Bracket, BracketRound, Matchup, RoundStatus, Seed, Slot } from "./types"

// The championship bracket, worked out from the league's rules rather than read from the games:
// a playoff game's row only reaches the DB with its score, and from round 2 on every team plays
// every week (placement games), so the rows alone can't say which games are the bracket.
//
// Six teams, seeds 1 and 2 on byes. Round 1 is 3 v 6 and 4 v 5. Round 2 is re-seeded: the 1 seed
// plays the lowest seed left, the 2 seed the other. Round 3 is the title game between the semifinal
// winners and a 3rd-place game between the semifinal losers. Scores are attached from the sides.
export function buildBracket(seeds: Seed[], playoffSides: Side[], playoffWeeks: Week[]): Bracket {
  const weeks = [...playoffWeeks].sort((a, b) => a.week_no - b.week_no)
  const seedOf = new Map(seeds.map((s) => [s.manager, s.seed]))
  const top = seeds.slice(0, 6).map((s) => s.manager)
  const side = new Map(playoffSides.map((s) => [`${s.week_no}|${s.manager}|${s.opponent}`, s]))

  const known = (manager: string, week: number, opponent: string | null): Slot => {
    const s = opponent ? side.get(`${week}|${manager}|${opponent}`) : undefined
    return { manager, seed: seedOf.get(manager) ?? null, points: s?.pf ?? null, won: s?.win ?? null }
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
  const played = (games: Matchup[]) => games.every((g) => g.a.won != null && g.b.won != null)
  const winner = (g: Matchup) => (g.a.won ? g.a.manager! : g.b.manager!)
  const loser = (g: Matchup) => (g.a.won ? g.b.manager! : g.a.manager!)
  const bySeed = (ms: string[]) => [...ms].sort((m, n) => seedOf.get(m)! - seedOf.get(n)!)

  const [w1, w2, w3] = weeks.map((w) => w.week_no)
  const [s1, s2, s3, s4, s5, s6] = top

  const r1 = [game(w1, "round", s3, s6), game(w1, "round", s4, s5)]
  const r1Done = played(r1)

  let r2: Matchup[]
  if (r1Done) {
    const alive = bySeed([s1, s2, ...r1.map(winner)])
    r2 = [game(w2, "round", alive[0], alive[3]), game(w2, "round", alive[1], alive[2])]
  } else {
    r2 = [game(w2, "round", s1, tbd("Lowest remaining seed")), game(w2, "round", s2, tbd("Highest remaining seed"))]
  }
  const r2Done = r1Done && played(r2)

  const r3 = r2Done
    ? [game(w3, "title", winner(r2[0]), winner(r2[1])), game(w3, "third", loser(r2[0]), loser(r2[1]))]
    : [
        game(w3, "title", tbd("Semifinal winner"), tbd("Semifinal winner")),
        game(w3, "third", tbd("Semifinal loser"), tbd("Semifinal loser")),
      ]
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

  const outIn: Bracket["outIn"] = {}
  if (r1Done) for (const g of r1) outIn[loser(g)] = 1
  if (r2Done) for (const g of r2) outIn[loser(g)] = 2
  const [title, third] = r3
  if (r3Done) outIn[loser(title)] = 3

  return {
    rounds,
    champion: r3Done ? winner(title) : null,
    runnerUp: r3Done ? loser(title) : null,
    third: r3Done ? winner(third) : null,
    outIn,
  }
}
