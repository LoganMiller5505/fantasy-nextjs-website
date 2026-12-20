import { expect, test } from "vitest"
import type { Espn, RosterSpot } from "@/lib/espn"
import type { RosterBase } from "@/app/statistics/_lib/espn/base"
import { seasonStory } from "./story"

const emptyEspn = (over: Partial<Espn> = {}): Espn => ({
  teams: [], periods: [], roster: [], players: {}, picks: [], seasonPoints: [], trades: [], moves: [], slots: [], waivers: [], categories: [], ...over,
})
const NAMES: Record<number, [string, string]> = { 1: ["Ja'Marr Chase", "WR"], 2: ["Brock Purdy", "QB"] }
const fakeBase = (starts: RosterSpot[]): RosterBase =>
  ({
    weeks: [],
    starts,
    allStarts: starts,
    rostered: starts,
    origin: () => "Draft",
    week: (_y: number, p: number) => `W${p}`,
    name: (id: number) => NAMES[id]?.[0] ?? `#${id}`,
    position: (id: number) => NAMES[id]?.[1] ?? "RB",
  }) as RosterBase
const start = (year: number, period: number, manager: string, player_id: number, points: number): RosterSpot => ({
  year, period, manager, player_id, slot: "WR", starter: true, points, projected: null, pro_team: null,
})

const starts = [start(2026, 1, "James", 1, 30), start(2026, 2, "James", 1, 31), start(2025, 1, "James", 1, 90), start(2026, 1, "Logan", 2, 20)]

test("each team's MVP counts only that season's starters", () => {
  const story = seasonStory(emptyEspn(), fakeBase(starts), 2026)
  expect(story.byTeam.James.mvp).toEqual({ name: "Ja'Marr Chase", position: "WR", points: 61 })
  expect(story.byTeam.Logan.mvp).toEqual({ name: "Brock Purdy", position: "QB", points: 20 })
})

test("the Player MVP award is the season's top starter for one team, linking to that season's scoring tab", () => {
  const mvp = seasonStory(emptyEspn(), fakeBase(starts), 2026).awards.find((a) => a.title === "Player MVP")
  expect(mvp).toEqual({
    title: "Player MVP",
    manager: "James",
    headline: "Ja'Marr Chase",
    detail: "61 pts for James",
    href: "/statistics/scoring?season=2026",
  })
})

test("awards with no data are left out", () => {
  expect(seasonStory(emptyEspn(), fakeBase([]), 2026).awards).toEqual([])
})

test("a team with nothing on ESPN that season has every field empty", () => {
  const story = seasonStory(emptyEspn({ teams: [{ year: 2026, manager: "Logan", name: "Team" }] }), fakeBase([]), 2026)
  expect(story.byTeam.Logan).toEqual({ mvp: null, bestPick: null, worstPick: null, bestTrade: null, efficiency: null, leftPerWeek: null })
})

test("a team with no trades has no best trade", () => {
  expect(seasonStory(emptyEspn(), fakeBase(starts), 2026).byTeam.James.bestTrade).toBeNull()
})
