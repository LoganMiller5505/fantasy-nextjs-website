import { expect, test } from "vitest"
import { buildLadder } from "./ladder"
import { seeds2025 as seeds, upTo, weeks2025 as weeks } from "./test-helpers"

const pairs = (l: ReturnType<typeof buildLadder>, i: number) => l.weeks[i].games.map((g) => [g.a.manager, g.b.manager])

test("2025 ladder reproduces all nine games", () => {
  const l = buildLadder(seeds, upTo(17), weeks)
  expect(pairs(l, 0)).toEqual([["Ethan", "Andy"], ["Cali", "Nick"], ["Matt", "Landon"]])
  expect(pairs(l, 1)).toEqual([["Andy", "Nick"], ["Matt", "Ethan"], ["Cali", "Landon"]])
  expect(pairs(l, 2)).toEqual([["Andy", "Ethan"], ["Landon", "Nick"], ["Matt", "Cali"]])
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
  expect(pairs(l, 2)).toEqual([["Andy", "Ethan"], ["Landon", "Nick"], ["Matt", "Cali"]])
  expect(l.weeks[2].games[0].a.points).toBeNull()
  expect(l.lastPlace).toBeNull()
})

test("before the bowl: week 15 pairs by seed, later weeks unknown", () => {
  const l = buildLadder(seeds, [], weeks)
  expect(l.weeks.map((w) => w.status)).toEqual(["next", "later", "later"])
  expect(pairs(l, 0)).toEqual([["Ethan", "Andy"], ["Cali", "Nick"], ["Matt", "Landon"]])
  expect(l.weeks[1].games).toEqual([])
})

test("points never move anyone: the order is set by results alone", () => {
  // Nick loses the Week 16 top game with a tiny score. He still only drops to the middle game.
  const low = upTo(16).map((s) => (s.week_no === 16 && s.manager === "Nick" ? { ...s, pf: 10 } : s))
  const l = buildLadder(seeds, low, weeks)
  expect(pairs(l, 2)).toEqual([["Andy", "Ethan"], ["Landon", "Nick"], ["Matt", "Cali"]])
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

test("safe from last place: whoever can no longer reach the last week's bottom game", () => {
  expect(buildLadder(seeds, [], weeks).safe).toEqual([])
  // Week 16's top game (Andy v Nick) can only feed Week 17's top two games
  expect(buildLadder(seeds, upTo(15), weeks).safe.sort()).toEqual(["Andy", "Nick"])
  // Week 17's bottom game is Matt v Cali: one of them finishes last
  expect(buildLadder(seeds, upTo(16), weeks).safe.sort()).toEqual(["Andy", "Ethan", "Landon", "Nick"])
  expect(buildLadder(seeds, upTo(17), weeks).safe.sort()).toEqual(["Andy", "Cali", "Ethan", "Landon", "Nick"])
})

test("once the bowl is over, the final standing is by placement game: top game 7th/8th, middle 9th/10th, bottom 11th/12th", () => {
  const l = buildLadder(seeds, upTo(17), weeks)
  expect(l.standing.map((r) => r.manager)).toEqual(["Andy", "Ethan", "Landon", "Nick", "Cali", "Matt"])
  // Before that, the standing is the order going into the next week: winners, then losers
  expect(buildLadder(seeds, upTo(16), weeks).standing.map((r) => r.manager)).toEqual(["Andy", "Ethan", "Landon", "Nick", "Matt", "Cali"])
})

// Games ESPN has settled before the week is final move their teams on at once
const early = (week: number, winner: string, loser: string) => ({ week, winner, loser })
const names = (rungs: { manager: string | null; feed?: string }[]) => rungs.map((r) => r.manager ?? r.feed)

test("a decided game fills its teams' places in the next week and the standing, with feeds for the rest", () => {
  const l = buildLadder(seeds, upTo(15), weeks, [early(16, "Andy", "Nick")])
  expect(l.weeks.map((w) => w.status)).toEqual(["played", "next", "later"])
  expect(l.weeks[1].games[0]).toMatchObject({ a: { manager: "Andy", won: true, points: null }, b: { manager: "Nick", won: false } })
  const next = ["Andy", "Winner of Matt v Ethan", "Winner of Cali v Landon", "Nick", "Loser of Matt v Ethan", "Loser of Cali v Landon"]
  expect(names(l.weeks[2].order)).toEqual(next)
  expect(l.weeks[2].games[0]).toMatchObject({ a: { manager: "Andy" }, b: { manager: null, feed: "Winner of Matt v Ethan" } })
  expect(names(l.standing)).toEqual(next)
  expect(l.standing[0]).toMatchObject({ manager: "Andy", wins: 2, losses: 0, move: null })
  expect(l.standing[3]).toMatchObject({ manager: "Nick", wins: 1, losses: 1, move: "down" })
})

test("safe from last place counts the decided games", () => {
  // Landon beats Cali: Cali is in the last week's bottom game, against the middle game's loser
  const l = buildLadder(seeds, upTo(15), weeks, [early(16, "Landon", "Cali")])
  expect(l.safe.sort()).toEqual(["Andy", "Landon", "Nick"])
})

test("the whole week decided: next week is exact, still waiting on its final", () => {
  const all = [early(16, "Andy", "Nick"), early(16, "Ethan", "Matt"), early(16, "Landon", "Cali")]
  const l = buildLadder(seeds, upTo(15), weeks, all)
  expect(l.weeks.map((w) => w.status)).toEqual(["played", "next", "later"])
  expect(pairs(l, 2)).toEqual([["Andy", "Ethan"], ["Landon", "Nick"], ["Matt", "Cali"]])
  expect(l.safe.sort()).toEqual(["Andy", "Ethan", "Landon", "Nick"])
})

test("a decided toilet bowl sets last place early, with the last week's placings", () => {
  const l = buildLadder(seeds, upTo(16), weeks, [early(17, "Cali", "Matt")])
  expect(l.weeks[2].status).toBe("next")
  expect(l.lastPlace).toBe("Matt")
  expect(names(l.standing)).toEqual(["Andy", "Ethan", "Landon", "Nick", "Cali", "Matt"])
  expect(l.safe.sort()).toEqual(["Andy", "Cali", "Ethan", "Landon", "Nick"])
})
