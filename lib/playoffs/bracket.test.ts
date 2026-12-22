import { expect, test } from "vitest"
import { buildBracket } from "./bracket"
import { seeds2025 as seeds, upTo, weeks2025 as weeks } from "./test-helpers"

const names = (b: ReturnType<typeof buildBracket>, r: number) => b.rounds[r].games.map((g) => [g.a.manager, g.b.manager])

test("2025 full bracket", () => {
  const b = buildBracket(seeds, upTo(17), weeks)
  expect(names(b, 0)).toEqual([["Max", "Logan"], ["Dillon", "Robert"]])
  expect(b.rounds[0].byes.map((s) => s.manager)).toEqual(["Whieldon", "James"])
  expect(names(b, 1)).toEqual([["Whieldon", "Robert"], ["James", "Max"]])
  expect(b.rounds[2].games.find((g) => g.kind === "title")).toMatchObject({ a: { manager: "Whieldon", won: false }, b: { manager: "James", won: true } })
  expect(b.rounds[2].games.find((g) => g.kind === "third")).toMatchObject({ a: { manager: "Max", won: false }, b: { manager: "Robert", won: true } })
  expect(b).toMatchObject({ champion: "James", runnerUp: "Whieldon", third: "Robert" })
  expect(b.outIn).toMatchObject({ Logan: 1, Dillon: 1, Max: 2, Robert: 2, Whieldon: 3 })
  expect(b.rounds.map((r) => r.status)).toEqual(["played", "played", "played"])
})

test("before R1: matchups from seeds, later rounds are feeds", () => {
  const b = buildBracket(seeds, [], weeks)
  expect(b.rounds.map((r) => r.status)).toEqual(["next", "later", "later"])
  expect(b.rounds[0].games[0].a.points).toBeNull()
  expect(b.rounds[1].games[0].a.manager).toBe("Whieldon")
  expect(b.rounds[1].games[0].b).toMatchObject({ manager: null, feed: "Lowest remaining seed" })
  expect(b.champion).toBeNull()
})

test("after R1: semis are exact", () => {
  const b = buildBracket(seeds, upTo(15), weeks)
  expect(b.rounds[1].status).toBe("next")
  expect(names(b, 1)).toEqual([["Whieldon", "Robert"], ["James", "Max"]])
  expect(b.rounds[2].games[0].a).toMatchObject({ manager: null, feed: "Semifinal winner" })
})

test("reseeds when 6 wins", () => {
  // Swap the R1 results so Logan (6) and Dillon (4) win
  const flipped = upTo(15).map((s) => (["Logan", "Max", "Dillon", "Robert"].includes(s.manager) ? { ...s, win: !s.win } : s))
  const b = buildBracket(seeds, flipped, weeks)
  expect(names(b, 1)).toEqual([["Whieldon", "Logan"], ["James", "Dillon"]])
})

test("agrees with seasonResults on 2025", async () => {
  const { seasonResults, playedSides } = await import("@/app/statistics/_lib/stats")
  const { LEAGUE_2025 } = await import("./fixtures-2025")
  const r = seasonResults(LEAGUE_2025, playedSides(LEAGUE_2025)).find((x) => x.year === 2025)!
  const b = buildBracket(seeds, upTo(17), weeks)
  expect([b.champion, b.runnerUp, b.third]).toEqual([r.champion, r.runnerUp, r.third])
})

// Opponents re-paired within one week, keeping each side's result (so the week stays consistent)
const repair = (week: number, opp: Record<string, string>) =>
  upTo(17).map((s) => (s.week_no === week && opp[s.manager] ? { ...s, opponent: opp[s.manager] } : s))

test("a played round shows the games that were actually played, even when they differ from the rule", () => {
  const swapped = repair(16, { Whieldon: "Max", Max: "Whieldon", James: "Robert", Robert: "James" })
  const b = buildBracket(seeds, swapped, weeks)
  expect(names(b, 1)).toEqual([["Whieldon", "Max"], ["James", "Robert"]])
  expect(b.rounds.map((r) => r.status)).toEqual(["played", "played", "played"])
  expect(b.rounds[1].games[0]).toMatchObject({ a: { won: true }, b: { won: false } })
  expect(b.outIn).toMatchObject({ Max: 2, Robert: 2 })
  expect(b.champion).toBe("James")
})

// Games ESPN has settled before the week is final move their winners on at once
const early = (week: number, winner: string, loser: string) => ({ week, winner, loser })
const feeds = (b: ReturnType<typeof buildBracket>, r: number) => b.rounds[r].games.map((g) => [g.a.manager ?? g.a.feed, g.b.manager ?? g.b.feed])

test("3 v 6 decided: both semifinals are set but for the 4 v 5 winner, and the round stays current", () => {
  const b = buildBracket(seeds, [], weeks, [early(15, "Max", "Logan")])
  expect(b.rounds[0].games[0]).toMatchObject({ a: { manager: "Max", won: true, points: null }, b: { manager: "Logan", won: false } })
  expect(b.rounds.map((r) => r.status)).toEqual(["next", "later", "later"])
  expect(feeds(b, 1)).toEqual([["Whieldon", "Winner of 4 v 5"], ["James", "Max"]])
  expect(b.outIn).toEqual({ Logan: 1 })
})

test("the 6 seed winning early takes the 1 seed's semifinal", () => {
  const b = buildBracket(seeds, [], weeks, [early(15, "Logan", "Max")])
  expect(feeds(b, 1)).toEqual([["Whieldon", "Logan"], ["James", "Winner of 4 v 5"]])
})

test("only 4 v 5 decided: the semifinal opponents still depend on 3 v 6", () => {
  const b = buildBracket(seeds, [], weeks, [early(15, "Robert", "Dillon")])
  expect(feeds(b, 1)).toEqual([["Whieldon", "Lowest remaining seed"], ["James", "Highest remaining seed"]])
  expect(b.outIn).toEqual({ Dillon: 1 })
})

test("both Round 1 games decided: the semis are exact before the week is final", () => {
  const b = buildBracket(seeds, [], weeks, [early(15, "Max", "Logan"), early(15, "Robert", "Dillon")])
  expect(names(b, 1)).toEqual([["Whieldon", "Robert"], ["James", "Max"]])
  expect(b.rounds.map((r) => r.status)).toEqual(["next", "later", "later"])
})

test("a decided semifinal fills its title-game and 3rd-place slots", () => {
  const b = buildBracket(seeds, upTo(15), weeks, [early(16, "Whieldon", "Robert")])
  expect(b.rounds.map((r) => r.status)).toEqual(["played", "next", "later"])
  expect(feeds(b, 2)).toEqual([["Whieldon", "Semifinal winner"], ["Robert", "Semifinal loser"]])
  expect(b.outIn).toMatchObject({ Robert: 2 })
})

test("a decided title game names the champion while the round is still current", () => {
  const b = buildBracket(seeds, upTo(16), weeks, [early(17, "James", "Whieldon")])
  expect(b).toMatchObject({ champion: "James", runnerUp: "Whieldon", third: null })
  expect(b.rounds[2].status).toBe("next")
})

test("a decided game the rules didn't pair is ignored", () => {
  const b = buildBracket(seeds, [], weeks, [early(15, "Max", "Dillon"), early(16, "Max", "Logan")])
  expect(b.rounds[0].games.every((g) => g.a.won == null)).toBe(true)
  expect(b.outIn).toEqual({})
})
