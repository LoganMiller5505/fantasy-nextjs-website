import type { Week } from "@/lib/league"
import type { Side } from "@/app/statistics/_lib/stats"
import type { Bracket, Ladder, Seed } from "./types"

export type FinalPlace = { place: number; manager: string; seed: number }

// The weeks whose games between the Round 1 losers decide 5th place: Weeks 16 and 17 through 2025,
// Week 16 alone from 2026
export function fifthPlaceWeeks(year: number, playoffWeeks: Week[]): number[] {
  const weeks = [...playoffWeeks].sort((a, b) => a.week_no - b.week_no).map((w) => w.week_no)
  return year <= 2025 ? weeks.slice(1) : weeks.slice(1, 2)
}

// The season's final places 1-12, once the last playoff week is played:
// 1-4   the title game and the 3rd-place game
// 5-6   the two Round 1 losers, who play each other after Round 1. Through 2025 their Week 16 and 17
//       points were added together; from 2026 only their Week 16 game counts.
// 7-12  the loser's bracket's last-week placement games, the bottom one being the toilet bowl (see
//       buildLadder's standing)
export function finalStandings(input: {
  year: number
  seeds: Seed[]
  bracket: Bracket
  ladder: Ladder
  playoffSides: Side[]
  playoffWeeks: Week[]
}): FinalPlace[] | null {
  const { year, seeds, bracket, ladder, playoffSides, playoffWeeks } = input
  if (!bracket.champion || !bracket.third || !ladder.lastPlace) return null
  const seedOf = (m: string) => seeds.find((s) => s.manager === m)!.seed
  const semis = Object.keys(bracket.outIn).filter((m) => bracket.outIn[m] === 2)
  const fourth = semis.find((m) => m !== bracket.third)!

  // The Round 1 losers, best first. Ties (or no rows) fall back to seed.
  const counted = fifthPlaceWeeks(year, playoffWeeks)
  const [x, y] = Object.keys(bracket.outIn).filter((m) => bracket.outIn[m] === 1)
  const rows = playoffSides.filter((s) => s.manager === x && s.opponent === y && counted.includes(s.week_no))
  const margin = rows.reduce((t, s) => t + s.pf - s.pa, 0)
  const r1 = margin > 0 ? [x, y] : margin < 0 ? [y, x] : [x, y].sort((a, b) => seedOf(a) - seedOf(b))

  const order = [bracket.champion, bracket.runnerUp!, bracket.third, fourth, ...r1, ...ladder.standing.map((r) => r.manager!)]
  return order.map((manager, i) => ({ place: i + 1, manager, seed: seedOf(manager) }))
}
