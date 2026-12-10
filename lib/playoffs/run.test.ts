import { expect, test } from "vitest"
import { buildBracket } from "./bracket"
import { buildLadder } from "./ladder"
import { bowlRun, bracketRun, seasonEnd } from "./run"
import { seeds2025 as seeds, upTo, weeks2025 as weeks } from "./test-helpers"

const sides = upTo(17)
const bracket = buildBracket(seeds, sides, weeks)
const ladder = buildLadder(seeds, sides, weeks)
const seedOf = (m: string) => seeds.find((s) => s.manager === m)!

test("the champion's run: a bye, the semifinal, then the two-week final", () => {
  expect(bracketRun(bracket, weeks, "James")).toEqual([
    { label: "Round 1", week: 15, double: false, bye: true, opponent: null, opponentSeed: null, points: null, against: null, won: null },
    { label: "Semifinal", week: 16, double: false, bye: false, opponent: "Max", opponentSeed: 3, points: 142.76, against: 75.1, won: true },
    { label: "Final", week: 17, double: true, bye: false, opponent: "Whieldon", opponentSeed: 1, points: 223.02, against: 207.8, won: true },
  ])
})

test("a 3rd-place game is labelled as one", () => {
  expect(bracketRun(bracket, weeks, "Robert").map((g) => g.label)).toEqual(["Round 1", "Semifinal", "3rd-place game"])
})

test("last place's run through the toilet bowl, week by week", () => {
  expect(bowlRun(ladder, weeks, "Matt")).toEqual([
    { label: "Week 15", week: 15, double: false, bye: false, opponent: "Landon", opponentSeed: 12, points: 100.1, against: 85.94, won: true },
    { label: "Week 16", week: 16, double: false, bye: false, opponent: "Ethan", opponentSeed: 7, points: 73.54, against: 142.06, won: false },
    { label: "Week 17", week: 17, double: true, bye: false, opponent: "Cali", opponentSeed: 9, points: 180.92, against: 225.42, won: false },
  ])
})

test("season end: résumé plus scoring, with a double week's points halved for the per-game average", () => {
  const james = seasonEnd(seedOf("James"), bracketRun(bracket, weeks, "James"))
  expect(james.points).toBeCloseTo(365.78)
  expect(james.ppg).toBeCloseTo((142.76 + 223.02 / 2) / 2) // the bye isn't a game
  expect(james.regularPpg).toBeCloseTo(1710.82 / 14)
  expect(james.record).toEqual([2, 0])

  const matt = seasonEnd(seedOf("Matt"), bowlRun(ladder, weeks, "Matt"))
  expect(matt.points).toBeCloseTo(354.56)
  expect(matt.ppg).toBeCloseTo((100.1 + 73.54 + 180.92 / 2) / 3)
  expect(matt.record).toEqual([1, 2])
})

test("games not yet played are left out", () => {
  const partial = upTo(16)
  const b = buildBracket(seeds, partial, weeks)
  expect(bracketRun(b, weeks, "James").map((g) => g.label)).toEqual(["Round 1", "Semifinal"])
})
