import { expect, test } from "vitest"
import { buildBracket } from "./bracket"
import { buildLadder } from "./ladder"
import { finalStandings } from "./standings"
import { seeds2025 as seeds, upTo, weeks2025 as weeks } from "./test-helpers"

const standings = (n: number, year = 2025) => {
  const sides = upTo(n)
  return finalStandings({ year, seeds, bracket: buildBracket(seeds, sides, weeks), ladder: buildLadder(seeds, sides, weeks), playoffSides: sides, playoffWeeks: weeks })
}

test("2025 final standings: bracket, 5th by two-week total, loser's bracket placement games", () => {
  expect(standings(17)!.map((p) => p.manager)).toEqual([
    "James", "Whieldon", "Robert", "Max", // champion, runner-up, 3rd-place game
    "Logan", "Dillon", // Round 1 losers: Logan 311.42 over Weeks 16-17, Dillon 291.78
    "Andy", "Ethan", // Week 17 top placement game
    "Landon", "Nick", // middle
    "Cali", "Matt", // bottom: Matt last
  ])
  expect(standings(17)!.map((p) => p.place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
})

test("from 2026, 5th place is the Week 16 game alone", () => {
  // Dillon beat Logan 127.9-109.22 in Week 16
  expect(standings(17, 2026)!.slice(4, 6).map((p) => p.manager)).toEqual(["Dillon", "Logan"])
})

test("no final standings until the last week is played", () => {
  expect(standings(16)).toBeNull()
})
