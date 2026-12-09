import { expect, test } from "vitest"
import { buildLadder } from "./ladder"
import { seeds2025 as seeds, upTo, weeks2025 as weeks } from "./test-helpers"

const pairs = (l: ReturnType<typeof buildLadder>, i: number) => l.weeks[i].games.map((g) => [g.a.manager, g.b.manager])

test("2025 ladder reproduces all nine games", () => {
  const l = buildLadder(seeds, upTo(17), weeks)
  expect(pairs(l, 0)).toEqual([["Ethan", "Andy"], ["Cali", "Nick"], ["Matt", "Landon"]])
  expect(pairs(l, 1)).toEqual([["Andy", "Nick"], ["Matt", "Ethan"], ["Cali", "Landon"]])
  expect(pairs(l, 2)).toEqual([["Andy", "Ethan"], ["Nick", "Landon"], ["Matt", "Cali"]])
  // Every game has a result attached, so every pairing matched a real game
  expect(l.weeks.flatMap((w) => w.games).every((g) => g.a.won != null && g.a.won !== g.b.won)).toBe(true)
  expect(l.lastPlace).toBe("Matt")
  expect(l.weeks[1].order.map((r) => r.manager)).toEqual(["Andy", "Nick", "Matt", "Ethan", "Cali", "Landon"])
  expect(l.weeks[1].order.find((r) => r.manager === "Ethan")).toMatchObject({ position: 4, move: "down", wins: 0, losses: 1 })
  expect(l.standing.at(-1)!.manager).toBe("Matt")
})

test("next week's pairing is exact after scores land", () => {
  const l = buildLadder(seeds, upTo(16), weeks)
  expect(l.weeks.map((w) => w.status)).toEqual(["played", "played", "next"])
  expect(pairs(l, 2)).toEqual([["Andy", "Ethan"], ["Nick", "Landon"], ["Matt", "Cali"]])
  expect(l.weeks[2].games[0].a.points).toBeNull()
  expect(l.lastPlace).toBeNull()
})

test("before the bowl: week 15 pairs by seed, later weeks unknown", () => {
  const l = buildLadder(seeds, [], weeks)
  expect(l.weeks.map((w) => w.status)).toEqual(["next", "later", "later"])
  expect(pairs(l, 0)).toEqual([["Ethan", "Andy"], ["Cali", "Nick"], ["Matt", "Landon"]])
  expect(l.weeks[1].games).toEqual([])
})

test("ladder tie falls back to seed", () => {
  // Every bowl side in week 15 scored 100: wins split, points tie, so the order is winners by seed then losers by seed
  const bowl = new Set(seeds.slice(6).map((s) => s.manager))
  const even = upTo(15).filter((s) => bowl.has(s.manager)).map((s) => ({ ...s, pf: 100 }))
  const l = buildLadder(seeds, even, weeks)
  expect(l.weeks[1].order.map((r) => r.seed)).toEqual([8, 10, 11, 7, 9, 12])
})

test("a played week shows the games that were actually played, even when they differ from the rule", () => {
  const opp: Record<string, string> = { Andy: "Matt", Matt: "Andy", Ethan: "Nick", Nick: "Ethan" }
  const swapped = upTo(17).map((s) => (s.week_no === 16 && opp[s.manager] ? { ...s, opponent: opp[s.manager] } : s))
  const l = buildLadder(seeds, swapped, weeks)
  expect(l.weeks.map((w) => w.status)).toEqual(["played", "played", "played"])
  expect(pairs(l, 1)).toEqual([["Andy", "Matt"], ["Nick", "Ethan"], ["Cali", "Landon"]])
  expect(l.weeks[1].games.every((g) => g.a.won != null && g.a.won !== g.b.won)).toBe(true)
  expect(l.lastPlace).toBe("Matt")
})

test("safe from last place: nobody until the last week's pairings are set, then everyone outside the 5 v 6 game", () => {
  // After week 15 any team can still drop to the bottom two (a loss leaves up to four teams at 1-1,
  // ranked by points not yet scored), so nobody is safe
  expect(buildLadder(seeds, [], weeks).safe).toEqual([])
  expect(buildLadder(seeds, upTo(15), weeks).safe).toEqual([])
  // Week 17's 5 v 6 game is Matt v Cali: one of them finishes last
  expect(buildLadder(seeds, upTo(16), weeks).safe.sort()).toEqual(["Andy", "Ethan", "Landon", "Nick"])
  expect(buildLadder(seeds, upTo(17), weeks).safe.sort()).toEqual(["Andy", "Cali", "Ethan", "Landon", "Nick"])
})
