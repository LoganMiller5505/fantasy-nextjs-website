import { expect, test } from "vitest"
import type { Espn, RosterSpot } from "@/lib/espn"
import type { RosterBase } from "@/app/statistics/_lib/espn/base"
import { seasonStory } from "./story"

const emptyEspn = (over: Partial<Espn> = {}): Espn => ({
  teams: [], periods: [], roster: [], players: {}, picks: [], seasonPoints: [], trades: [], moves: [], slots: [], waivers: [], categories: [], ...over,
})
const NAMES: Record<number, [string, string]> = {
  1: ["Ja'Marr Chase", "WR"], 2: ["Brock Purdy", "QB"], 3: ["Christian McCaffrey", "RB"], 4: ["Bijan Robinson", "RB"],
}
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
  expect(story.byTeam.Logan).toEqual({ mvp: null, bestPick: null, worstPick: null, bestTrade: null })
})

test("a team with no trades has no best trade", () => {
  expect(seasonStory(emptyEspn(), fakeBase(starts), 2026).byTeam.James.bestTrade).toBeNull()
})

test("there are no lineup awards, even in a season with lineup weeks", () => {
  const week = { year: 2026, manager: "James", started: 100, optimal: 120, bench: 30, side: null, projected: 110, oppProjected: null }
  const base = { ...fakeBase(starts), weeks: [week] } as unknown as RosterBase
  const titles = seasonStory(emptyEspn(), base, 2026).awards.map((a) => a.title)
  expect(titles).not.toContain("Best lineup setter")
  expect(titles).not.toContain("Most left on the bench")
})

test("the Draft bust is the season's worst early pick, right after the Draft steal", () => {
  const espn = emptyEspn({
    picks: [
      { year: 2026, overall: 1, round: 1, round_pick: 1, manager: "James", player_id: 3, auto: false },
      { year: 2026, overall: 2, round: 2, round_pick: 1, manager: "Logan", player_id: 4, auto: false },
    ],
    seasonPoints: [{ year: 2026, player_id: 3, points: 10 }, { year: 2026, player_id: 4, points: 200 }],
  })
  const { awards } = seasonStory(espn, fakeBase([]), 2026)
  expect(awards.map((a) => a.title)).toEqual(["Draft steal", "Draft bust"])
  expect(awards[1]).toEqual({
    title: "Draft bust", manager: "James", headline: "C. McCaffrey", detail: "Round 1, finished RB2", href: "/statistics/draft?season=2026",
  })
})
