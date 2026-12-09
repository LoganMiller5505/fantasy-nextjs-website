import { expect, test } from "vitest"
import type { League } from "@/lib/league"
import { LEAGUE_2025 } from "./fixtures-2025"
import { leagueAsOf, parsePreviewParams, phaseOf } from "./phase"

// A 2026 shaped like today: 2025's schedule copied forward, week 14 on the books but unscored, and
// no playoff rows yet
const copy2026 = (l: League): League => ({
  ...l,
  teams: [...l.teams, ...l.teams.filter((t) => t.year === 2025).map((t) => ({ ...t, year: 2026 }))],
  weeks: [...l.weeks, ...l.weeks.filter((w) => w.year === 2025).map((w) => ({ ...w, year: 2026 }))],
  games: [
    ...l.games,
    ...l.games
      .filter((g) => g.year === 2025 && g.week_no <= 14)
      .map((g) => ({ ...g, year: 2026, points: g.week_no === 14 ? null : g.points })),
  ],
})
const full = copy2026(LEAGUE_2025)

test("phases: the playoff page starts once the regular season is fully scored", () => {
  expect(phaseOf(full, 2026)).toEqual({ kind: "regular" })
  expect(phaseOf(leagueAsOf(full, 2025, 10), 2025)).toEqual({ kind: "regular" })
  expect(phaseOf(leagueAsOf(full, 2025, 13), 2025)).toEqual({ kind: "regular" })
  expect(phaseOf(leagueAsOf(full, 2025, 14), 2025)).toEqual({ kind: "round", round: 1 })
  expect(phaseOf(leagueAsOf(full, 2025, 15), 2025)).toEqual({ kind: "round", round: 2 })
  expect(phaseOf(leagueAsOf(full, 2025, 16), 2025)).toEqual({ kind: "round", round: 3 })
  expect(phaseOf(leagueAsOf(full, 2025, 17), 2025)).toEqual({ kind: "champion" })
})

test("asOf drops playoff rows but keeps regular rows unscored", () => {
  const l = leagueAsOf(full, 2025, 13)
  expect(l.games.some((g) => g.year === 2025 && g.week_no === 15)).toBe(false)
  const wk14 = l.games.filter((g) => g.year === 2025 && g.week_no === 14)
  expect(wk14.length).toBe(12)
  expect(wk14.every((g) => g.points === null)).toBe(true)
  expect(l.games.filter((g) => g.year === 2025 && g.week_no === 13).every((g) => g.points !== null)).toBe(true)
  expect(l.teams.every((t) => t.year <= 2025)).toBe(true)
  expect(l.games.filter((g) => g.year === 2024)).toEqual(full.games.filter((g) => g.year === 2024))
})

test("parsePreviewParams", () => {
  expect(parsePreviewParams({ year: "2025", asOf: "15" }, [2024, 2025, 2026])).toEqual({ year: 2025, asOf: 15 })
  expect(parsePreviewParams({ year: "2025" }, [2025])).toEqual({ year: 2025, asOf: null })
  expect(parsePreviewParams({ year: "1999", asOf: "x" }, [2025])).toEqual({ year: null, asOf: null })
  expect(parsePreviewParams({ year: ["2025", "2026"], asOf: "99" }, [2025])).toEqual({ year: null, asOf: null })
  expect(parsePreviewParams({ year: "2025", asOf: "14.5" }, [2025])).toEqual({ year: 2025, asOf: null })
  expect(parsePreviewParams({ asOf: "15" }, [2025])).toEqual({ year: null, asOf: null })
})
