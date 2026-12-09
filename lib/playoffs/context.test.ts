import { expect, test } from "vitest"
import { playedSides } from "@/app/statistics/_lib/stats"
import { headToHead } from "./context"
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
