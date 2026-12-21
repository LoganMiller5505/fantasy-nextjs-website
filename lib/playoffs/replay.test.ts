import { expect, test } from "vitest"
import type { LiveSpot, LiveTeam } from "./live"
import { atMoment, estimateWin, replayMoment, withEstimates } from "./replay"

const team = (manager: string, starters: { projected: number | null; points?: number | null; status: "done" | "playing" | "to play" }[]): LiveTeam => {
  const s = starters.map((x, i) => ({ name: `P${i}`, slot: "RB", points: x.points ?? null, projected: x.projected, status: x.status }))
  const projected = s.reduce((t, x) => t + (x.status === "done" ? (x.points ?? 0) : Math.max(x.points ?? 0, x.projected ?? 0)), 0)
  return { manager, points: 0, projected, left: s.filter((x) => x.status !== "done").length, win: null, starters: s }
}

test("estimateWin: two identical teams are a toss-up", () => {
  const a = team("A", [{ projected: 15, status: "to play" }])
  const b = team("B", [{ projected: 15, status: "to play" }])
  expect(estimateWin(a, b)).toEqual([0.5, 0.5])
})

test("estimateWin: with nobody left to play, the team ahead has won", () => {
  const a = team("A", [{ projected: 10, points: 20, status: "done" }])
  const b = team("B", [{ projected: 10, points: 12, status: "done" }])
  expect(estimateWin(a, b)).toEqual([1, 0])
})

test("estimateWin: a 13-point projected edge with 6 starters left each matches ESPN's 60/40", () => {
  // 2026 Week 15, Landon v Max: ESPN had Landon at 0.6
  const six = (p: number) => Array.from({ length: 6 }, () => ({ projected: p, status: "to play" as const }))
  const landon = team("Landon", [{ projected: 10, points: 76.84, status: "done" }, ...six(12.7)])
  const max = team("Max", [{ projected: 10, points: 70.68, status: "done" }, ...six(11.5)])
  const [l, m] = estimateWin(landon, max)
  expect(l).toBeGreaterThan(0.55)
  expect(l).toBeLessThan(0.65)
  expect(l + m).toBeCloseTo(1, 10)
})

test("estimateWin: a missing projection adds no points and the smallest spread, never NaN", () => {
  const a = team("A", [{ projected: null, status: "to play" }])
  const b = team("B", [{ projected: null, status: "to play" }])
  expect(estimateWin(a, b)).toEqual([0.5, 0.5])
})

test("replayMoment: 4:30pm ET (21:30 UTC) on the Sunday the week's games are played", () => {
  const kickoffs = [
    new Date("2025-12-19T01:15:00Z"), // Thursday night
    new Date("2025-12-20T21:30:00Z"), // Saturday
    new Date("2025-12-21T18:00:00Z"),
    new Date("2025-12-21T18:00:00Z"),
    new Date("2025-12-21T21:25:00Z"),
    new Date("2025-12-22T01:20:00Z"), // Sunday night, the next UTC day
  ]
  expect(replayMoment(kickoffs)).toEqual(new Date("2025-12-21T21:30:00Z"))
})

const spot = (over: Partial<LiveSpot>): LiveSpot => ({
  manager: "Logan", name: "P", slot: "RB", points: 20, projected: 15, kickoff: null, official: true, hasTeam: true, acquired: null, ...over,
})
const moment = new Date("2025-12-21T21:30:00Z")

test("atMoment: a game over by then keeps its final points; one under way or to come has none yet", () => {
  const out = atMoment(
    [
      spot({ name: "early", kickoff: new Date("2025-12-21T18:00:00Z") }), // over by 21:30
      spot({ name: "late", kickoff: new Date("2025-12-21T21:25:00Z") }), // under way
      spot({ name: "night", kickoff: new Date("2025-12-22T01:20:00Z") }), // to come
      spot({ name: "bye", kickoff: null, points: null }),
    ],
    moment
  )
  expect(out.map((s) => [s.name, s.points, s.official])).toEqual([
    ["early", 20, true],
    ["late", null, false],
    ["night", null, false],
    ["bye", null, true],
  ])
})

// 2025 has no live numbers from ESPN, so a replay estimates where each side is headed
test("withEstimates gives a replayed team with no projection: done points + max(points, projection) while playing + projection to play", () => {
  const a = { ...team("A", [
    { projected: 21, points: 24.1, status: "done" },
    { projected: 14.2, points: 10, status: "playing" },
    { projected: 15, status: "to play" },
    { projected: null, status: "to play" },
  ]), projected: null }
  const b = { ...team("B", [{ projected: 10, status: "to play" }]), projected: 120 }
  const out = withEstimates({ "A|B": { week: 16, a, b, winner: null } })
  expect([out["A|B"].a.projected, out["A|B"].b.projected]).toEqual([53.3, 120])
})

test("withEstimates fills in games ESPN has no chance for, and leaves ESPN's own alone", () => {
  const a = team("A", [{ projected: 20, status: "to play" }])
  const b = team("B", [{ projected: 10, status: "to play" }])
  const out = withEstimates({
    "A|B": { week: 16, a, b, winner: null },
    "C|D": { week: 16, a: { ...a, manager: "C", win: 0.3 }, b: { ...b, manager: "D", win: 0.7 }, winner: null },
  })
  expect(out["A|B"].a.win).toBeGreaterThan(0.5)
  expect(out["A|B"].a.win! + out["A|B"].b.win!).toBeCloseTo(1, 10)
  expect([out["C|D"].a.win, out["C|D"].b.win]).toEqual([0.3, 0.7])
})
