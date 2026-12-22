import { expect, test } from "vitest"
import type { Game } from "@/lib/league"
import { espnFinals, withEspnFinals } from "./espn-finals"
import { ESPN_MATCHUPS_2025 } from "./fixtures-espn-2025"
import { LEAGUE_2025 } from "./fixtures-2025"
import { phaseOf } from "./phase"

// 2025 as if the Sheet hadn't uploaded any playoff week yet
const sheetless = { ...LEAGUE_2025, games: LEAGUE_2025.games.filter((g) => !(g.year === 2025 && g.week_no >= 15)) }
const sort = (gs: Game[]) => [...gs].sort((a, b) => a.week_no - b.week_no || a.manager.localeCompare(b.manager))
const weeksOf = (gs: Game[]) => new Set(gs.map((g) => g.week_no))

test("rule check: ESPN's 2025 finals reproduce the Sheet's playoff rows", () => {
  expect(sort(espnFinals(ESPN_MATCHUPS_2025, sheetless, 2025))).toEqual(
    sort(LEAGUE_2025.games.filter((g) => g.year === 2025 && g.week_no >= 15))
  )
})

test("the Sheet wins: a week with league rows is never filled", () => {
  expect(espnFinals(ESPN_MATCHUPS_2025, LEAGUE_2025, 2025)).toEqual([])
})

test("a week that's only partly final adds nothing for that week", () => {
  const first16 = ESPN_MATCHUPS_2025.findIndex((x) => x.week_no === 16 && x.away)
  const m = ESPN_MATCHUPS_2025.map((r, i) => (i === first16 ? { ...r, final: false } : r))
  expect(weeksOf(espnFinals(m, sheetless, 2025))).toEqual(new Set([15, 17]))
})

test("a week scheduled on ESPN but not started isn't filled, and its round stays upcoming", () => {
  const m = ESPN_MATCHUPS_2025.map((r) => (r.week_no === 17 ? { ...r, final: false, homePoints: 0, awayPoints: 0 } : r))
  const rows = espnFinals(m, sheetless, 2025)
  expect(weeksOf(rows)).toEqual(new Set([15, 16]))
  expect(phaseOf(withEspnFinals(sheetless, rows), 2025)).toEqual({ kind: "round", round: 3 })
})

test("an unmapped team blocks its week", () => {
  const first15 = ESPN_MATCHUPS_2025.findIndex((x) => x.week_no === 15 && x.away)
  const m = ESPN_MATCHUPS_2025.map((r, i) => (i === first15 ? { ...r, home: null } : r))
  expect(weeksOf(espnFinals(m, sheetless, 2025)).has(15)).toBe(false)
})

test("a game the loader couldn't map at all (both sides null) blocks its week too", () => {
  const first16 = ESPN_MATCHUPS_2025.findIndex((x) => x.week_no === 16 && x.away)
  const m = ESPN_MATCHUPS_2025.map((r, i) => (i === first16 ? { ...r, home: null, away: null } : r))
  expect(weeksOf(espnFinals(m, sheetless, 2025)).has(16)).toBe(false)
})

test("byes produce no rows", () => {
  // Week 15: 5 games (two in the bracket, three in the loser's bracket), two byes
  expect(espnFinals(ESPN_MATCHUPS_2025, sheetless, 2025).filter((g) => g.week_no === 15)).toHaveLength(10)
})

test("filled weeks move the phase on", () => {
  expect(phaseOf(withEspnFinals(sheetless, espnFinals(ESPN_MATCHUPS_2025, sheetless, 2025)), 2025)).toEqual({ kind: "champion" })
})

test("another season's matchups are ignored", () => {
  expect(espnFinals(ESPN_MATCHUPS_2025, sheetless, 2024)).toEqual([])
})
