import { expect, test } from "vitest"
import { playedSides } from "@/app/statistics/_lib/stats"
import { headToHead, playoffAppearances } from "./context"
import { LEAGUE_2025 } from "./fixtures-2025"

const all = playedSides(LEAGUE_2025)

test("headToHead counts this season and all time", () => {
  const meetings = all.filter((s) => s.manager === "Andy" && s.opponent === "Ethan")
  const season = meetings.filter((s) => s.year === 2025)
  const h = headToHead(all, "Andy", "Ethan", 2025)
  expect(h.season).toEqual([season.filter((s) => s.win).length, season.filter((s) => !s.win).length])
  expect(h.allTime).toEqual([meetings.filter((s) => s.win).length, meetings.filter((s) => !s.win).length])
  // The latest meeting is the 2025 bowl final week: Andy 246.42, Ethan 183.94
  expect(h.last).toEqual({ year: 2025, week: 17, winner: "Andy", margin: 62.5 })
})

test("headToHead with no meetings", () => {
  expect(headToHead(all, "Andy", "Nobody", 2025)).toEqual({ season: [0, 0], allTime: [0, 0], last: null })
})

test("playoff appearances: earlier seasons' brackets plus this one", () => {
  const r = (year: number, playoffTeams: string[]) => ({ year, playoffTeams })
  const results = [r(2023, ["Andy", "Max"]), r(2024, ["Max"]), r(2025, ["Max", "James"]), r(2026, ["Andy"])]
  // 2025 replayed at the champion: its own finished result mustn't count twice, and 2026 is later
  expect(playoffAppearances(results, 2025, ["Max", "James"])).toEqual({ Andy: 1, Max: 3, James: 1 })
})
