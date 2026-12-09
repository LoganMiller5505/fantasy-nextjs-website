import { expect, test } from "vitest"
import { playedSides } from "@/app/statistics/_lib/stats"
import { buildBracket } from "./bracket"
import { headToHead, storylines } from "./context"
import { LEAGUE_2025 } from "./fixtures-2025"
import { buildLadder } from "./ladder"
import { seeds2025 as seeds, upTo, weeks2025 as weeks } from "./test-helpers"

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

// 2025 with the final up next (week 16 uploaded)
const before = (sides = upTo(16)) => {
  const bracket = buildBracket(seeds, sides, weeks)
  return {
    matchups: bracket.rounds[2].games,
    sides: all.filter((s) => !(s.year === 2025 && s.playoff && s.week_no > 16)),
    year: 2025,
    ladder: buildLadder(seeds, sides, weeks),
    phase: { kind: "round", round: 3 } as const,
  }
}

test("storylines before the 2025 final", () => {
  const lines = storylines({ ...before(), champions: { 2024: "Matt" } })
  expect(lines).toContain("Whieldon is chasing a first title")
  expect(lines).toContain("James is chasing a first title")
  expect(lines).toContain("Matt is one loss from last place")
  expect(lines).toContain("Cali is one loss from last place")
  expect(lines.some((l) => l.includes("back-to-back"))).toBe(false)
  // Third-place teams aren't title contenders
  expect(lines.some((l) => l.startsWith("Max ") || l.startsWith("Robert "))).toBe(false)
})

test("storylines: a defending champion", () => {
  const lines = storylines({ ...before(), champions: { 2024: "James" } })
  expect(lines[0]).toBe("James is going for back-to-back titles")
  expect(lines).not.toContain("James is chasing a first title")
})

test("storylines: rematch and series lines come from headToHead", () => {
  const lines = storylines({ ...before(), champions: {} })
  const h = headToHead(before().sides, "Whieldon", "James", 2025)
  if (h.last && h.last.year === 2025)
    expect(lines).toContain(`Whieldon and James met in Week ${h.last.week}: ${h.last.winner} won by ${h.last.margin}`)
  const [w, l] = h.allTime
  if (w + l >= 3 && w !== l) expect(lines.some((x) => x.includes("leads the all-time series"))).toBe(true)
})

test("storylines: no title-chase lines while matchups are only projected", () => {
  const sides = upTo(0)
  const bracket = buildBracket(seeds, sides, weeks)
  const lines = storylines({
    matchups: bracket.rounds[0].games,
    sides: all.filter((s) => s.year < 2025 || !s.playoff),
    year: 2025,
    ladder: buildLadder(seeds, sides, weeks),
    phase: { kind: "clinching" },
    champions: { 2024: "Max" }, // Max is the projected 3 seed
  })
  expect(lines.some((l) => l.includes("back-to-back"))).toBe(false)
})
