import { expect, test } from "vitest"
import { DIVISION_2025, SIDES_2025 } from "./fixtures-2025"
import { seedTable } from "./seeds"

test("2025 seeds", () => {
  const seeds = seedTable(SIDES_2025.filter((s) => !s.playoff), (m) => DIVISION_2025[m])
  expect(seeds.map((s) => s.manager)).toEqual(["Whieldon", "James", "Max", "Dillon", "Robert", "Logan", "Ethan", "Andy", "Cali", "Nick", "Matt", "Landon"])
  expect(seeds[2]).toMatchObject({ seed: 3, wins: 8, losses: 6, divisionWinner: true })
  expect(seeds[3].divisionWinner).toBe(false)
})
