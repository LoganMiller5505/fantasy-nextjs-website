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

test("before round 1: the six are alive, the rest are in the toilet bowl", () => {
  const s = at(14)
  expect(Object.keys(s)).toHaveLength(12)
  expect(s.Whieldon).toBe("Still alive")
  expect(s.Logan).toBe("Still alive")
  expect(s.Matt).toBe("Toilet bowl")
})

test("after round 1: losers are out, the bowl's top game is safe", () => {
  const s = at(15)
  expect(s.Logan).toBe("Out in Round 1")
  expect(s.Dillon).toBe("Out in Round 1")
  expect(s.Max).toBe("Still alive")
  expect(s.Andy).toBe("Toilet bowl, safe")
  expect(s.Nick).toBe("Toilet bowl, safe")
  expect(s.Cali).toBe("Toilet bowl")
})

test("once it's over: champion, runner-up, third, last place", () => {
  const s = at(17)
  expect(s.James).toBe("Champion")
  expect(s.Whieldon).toBe("Runner-up")
  expect(s.Robert).toBe("3rd place")
  expect(s.Max).toBe("Out in the semis")
  expect(s.Logan).toBe("Out in Round 1")
  expect(s.Matt).toBe("Last place")
  expect(s.Andy).toBe("Toilet bowl")
})
