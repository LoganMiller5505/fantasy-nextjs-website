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
