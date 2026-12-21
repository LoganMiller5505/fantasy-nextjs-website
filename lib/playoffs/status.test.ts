import { expect, test } from "vitest"
import { buildBracket } from "./bracket"
import { buildLadder } from "./ladder"
import { playoffStatus } from "./status"
import { seeds2025 as seeds, upTo, weeks2025 as weeks } from "./test-helpers"

const at = (n: number) => {
  const sides = upTo(n)
  const s = playoffStatus(seeds, buildBracket(seeds, sides, weeks), buildLadder(seeds, sides, weeks))
  return Object.fromEntries(Object.entries(s).map(([m, v]) => [m, v.label]))
}

test("before round 1: the six are alive, the rest are on toilet bowl watch", () => {
  const s = at(14)
  expect(Object.keys(s)).toHaveLength(12)
  expect(s.Whieldon).toBe("Still alive")
  expect(s.Logan).toBe("Still alive")
  expect(s.Matt).toBe("Toilet bowl watch")
})

test("after round 1: losers are out, the loser's bracket's top game is safe", () => {
  const s = at(15)
  expect(s.Logan).toBe("Out in Round 1")
  expect(s.Dillon).toBe("Out in Round 1")
  expect(s.Max).toBe("Still alive")
  expect(s.Andy).toBe("Loser's bracket, safe")
  expect(s.Nick).toBe("Loser's bracket, safe")
  expect(s.Cali).toBe("Toilet bowl watch")
})

test("before the last week: the two in the bottom game are in the toilet bowl itself", () => {
  const s = at(16)
  expect(s.Matt).toBe("Toilet bowl")
  expect(s.Cali).toBe("Toilet bowl")
  expect(s.Landon).toBe("Loser's bracket, safe")
})

test("once it's over: champion, runner-up, third, last place", () => {
  const s = at(17)
  expect(s.James).toBe("Champion")
  expect(s.Whieldon).toBe("Runner-up")
  expect(s.Robert).toBe("3rd place")
  expect(s.Max).toBe("Out in the semis")
  expect(s.Logan).toBe("Out in Round 1")
  expect(s.Matt).toBe("Last place")
  expect(s.Andy).toBe("Loser's bracket")
})

test("each kind of status gets its own tone", () => {
  const tones = (n: number) => {
    const sides = upTo(n)
    const s = playoffStatus(seeds, buildBracket(seeds, sides, weeks), buildLadder(seeds, sides, weeks))
    return Object.fromEntries(Object.entries(s).map(([m, v]) => [m, v.tone]))
  }
  const mid = tones(16) // Matt and Cali in the toilet bowl, Landon safe, Whieldon and James alive
  expect([mid.Whieldon, mid.Landon, mid.Matt, mid.Logan]).toEqual(["alive", "safe", "bowl", "out"])
  expect(tones(15).Cali).toBe("watch")
  const end = tones(17)
  expect([end.James, end.Whieldon, end.Robert, end.Max, end.Matt, end.Andy]).toEqual(["champion", "second", "third", "out", "last", "out"])
})

// Tags follow games ESPN has settled before the week is final
const early = (n: number, decided: { week: number; winner: string; loser: string }[]) => {
  const sides = upTo(n)
  const s = playoffStatus(seeds, buildBracket(seeds, sides, weeks, decided), buildLadder(seeds, sides, weeks, decided))
  return Object.fromEntries(Object.entries(s).map(([m, v]) => [m, v.label]))
}

test("a decided game tags its loser out, and the toilet bowl's teams as soon as they're known", () => {
  expect(early(14, [{ week: 15, winner: "Max", loser: "Logan" }]).Logan).toBe("Out in Round 1")
  const s = early(15, [{ week: 16, winner: "Ethan", loser: "Matt" }, { week: 16, winner: "Landon", loser: "Cali" }])
  expect([s.Matt, s.Cali]).toEqual(["Toilet bowl", "Toilet bowl"])
  expect(early(16, [{ week: 17, winner: "Cali", loser: "Matt" }]).Matt).toBe("Last place")
})
