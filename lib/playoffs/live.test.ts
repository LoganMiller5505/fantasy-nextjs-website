import { expect, test } from "vitest"
import type { EspnMatchup } from "./espn-finals"
import { buildBracket } from "./bracket"
import { buildLadder } from "./ladder"
import { decidedGames, dropStale, liveRound, matchLive, pairKey, winLine, winPct, withLiveOdds, type LiveOdds, type LiveSpot } from "./live"
import { seeds2025, upTo, weeks2025 } from "./test-helpers"

const now = new Date("2026-12-27T20:00:00Z")
const before = new Date("2026-12-27T18:00:00Z")
const after = new Date("2026-12-28T01:20:00Z")

const game = (over: Partial<EspnMatchup> = {}): EspnMatchup => ({
  year: 2026, week_no: 16, home: "Logan", away: "Dillon", homePoints: 0, awayPoints: 0, final: false, ...over,
})
const spot = (over: Partial<LiveSpot>): LiveSpot => ({
  manager: "Logan", name: "Player", slot: "RB", points: null, projected: null, kickoff: after, official: false, hasTeam: true, acquired: before, ...over,
})

test("pairKey is the same either way round", () => {
  expect(pairKey("Logan", "Dillon")).toBe(pairKey("Dillon", "Logan"))
})

test("status: official is done, past kickoff is playing, future is to play, bye is done", () => {
  const r = liveRound([game()], [
    spot({ name: "A", slot: "QB", official: true, kickoff: before, points: 20 }),
    spot({ name: "B", slot: "RB", kickoff: before, points: 5 }),
    spot({ name: "C", slot: "WR", kickoff: after }),
    spot({ name: "D", slot: "TE", kickoff: null }),
  ], now)
  expect(r[pairKey("Logan", "Dillon")].a.starters.map((s) => s.status)).toEqual(["done", "playing", "to play", "done"])
})

// Projected totals are ESPN's only: the site doesn't make up its own
test("without ESPN's live projection, a team has no projected total", () => {
  const r = liveRound([game()], [
    spot({ slot: "QB", official: true, kickoff: before, points: 24.1, projected: 21 }),
    spot({ slot: "WR", kickoff: after, projected: 15 }),
  ], now)
  expect(r[pairKey("Logan", "Dillon")].a.projected).toBeNull()
})

test("a bye or a missing projection adds 0 points, never NaN", () => {
  const r = liveRound([game()], [spot({ slot: "TE", kickoff: null }), spot({ slot: "K", kickoff: after, projected: null })], now)
  expect(r[pairKey("Logan", "Dillon")].a.points).toBe(0)
})

test("points are the starters' points so far; left counts starters not done", () => {
  const r = liveRound([game()], [
    spot({ slot: "QB", official: true, kickoff: before, points: 24.1 }),
    spot({ slot: "RB", kickoff: before, points: 10.3 }),
    spot({ slot: "WR", kickoff: after }),
    spot({ manager: "Dillon", slot: "QB", official: true, kickoff: before, points: 12 }),
  ], now)
  const g = r[pairKey("Logan", "Dillon")]
  expect(g.week).toBe(16)
  expect([g.a.manager, g.a.points, g.a.left]).toEqual(["Logan", 34.4, 2])
  expect([g.b.manager, g.b.points, g.b.left]).toEqual(["Dillon", 12, 0])
})

test("starters follow the lineup's slot order", () => {
  const r = liveRound([game()], [spot({ name: "K", slot: "K" }), spot({ name: "Q", slot: "QB" }), spot({ name: "F", slot: "FLEX" })], now)
  expect(r[pairKey("Logan", "Dillon")].a.starters.map((s) => s.name)).toEqual(["Q", "F", "K"])
})

test("byes and unmapped games are left out", () => {
  const r = liveRound([game({ home: "Max", away: null }), game({ home: null, away: null })], [], now)
  expect(r).toEqual({})
})

// Deciding a game before ESPN makes the week final
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000)
const winnerOf = (spots: LiveSpot[], over: Partial<EspnMatchup> = {}) => liveRound([game(over)], spots, now)[pairKey("Logan", "Dillon")].winner

test("a final game keeps its place in the round, its winner by ESPN's points", () => {
  expect(winnerOf([], { final: true, homePoints: 101.5, awayPoints: 120 })).toBe("Dillon")
  expect(winnerOf([], { final: true, homePoints: 100, awayPoints: 100 })).toBeNull()
})

test("a game is decided once every starter on both teams is settled: official, a bye, or 5 hours past kickoff", () => {
  const spots = [
    spot({ slot: "QB", official: true, kickoff: hoursAgo(30), points: 20 }),
    spot({ slot: "TE", kickoff: null, points: null }), // bye
    spot({ manager: "Dillon", slot: "QB", kickoff: hoursAgo(6), points: 12 }),
  ]
  expect(winnerOf(spots)).toBe("Logan")
})

test("a game isn't decided while anyone could still score, or on a tie", () => {
  const done = spot({ manager: "Dillon", slot: "QB", official: true, kickoff: hoursAgo(30), points: 12 })
  // 4 hours after kickoff counts as done for players left, but not yet for deciding the game
  expect(winnerOf([spot({ slot: "QB", kickoff: hoursAgo(4), points: 30 }), done])).toBeNull()
  expect(winnerOf([spot({ slot: "QB", kickoff: hoursAgo(1), points: 30 }), done])).toBeNull()
  // ESPN gave him no NFL team: missing data, not a bye
  expect(winnerOf([spot({ slot: "QB", official: true, kickoff: hoursAgo(30), points: 30 }), spot({ slot: "RB", hasTeam: false, kickoff: null }), done])).toBeNull()
  expect(winnerOf([spot({ slot: "QB", official: true, kickoff: hoursAgo(30), points: 12 }), done])).toBeNull()
  // A team with no starters read can't be decided
  expect(winnerOf([done])).toBeNull()
})

test("decidedGames lists each decided game's winner and loser", () => {
  const r = liveRound(
    [game({ final: true, homePoints: 130, awayPoints: 99 }), game({ home: "Max", away: "Andy" })],
    [],
    now
  )
  expect(decidedGames(r)).toEqual([{ week: 16, winner: "Logan", loser: "Dillon" }])
  expect(decidedGames(null)).toEqual([])
})

// ESPN leaves a row behind for a starter who has since been dropped, so a slot can hold more players
// than the lineup has room for
const slots = { QB: 1, RB: 2, "D/ST": 1 }

test("dropStale keeps a slot within its count, keeping the row with an NFL team", () => {
  const kept = dropStale(
    [spot({ name: "Jets D/ST", slot: "D/ST" }), spot({ name: "Giants D/ST", slot: "D/ST", hasTeam: false, acquired: new Date("2026-11-04") })],
    slots
  )
  expect(kept.map((s) => s.name)).toEqual(["Jets D/ST"])
})

test("dropStale leaves a slot that's within its count alone, even without NFL teams", () => {
  const spots = [spot({ name: "A", hasTeam: false }), spot({ name: "B", hasTeam: false }), spot({ name: "Q", slot: "QB", hasTeam: false })]
  expect(dropStale(spots, slots)).toEqual(spots)
})

test("dropStale breaks a tie on the latest-added player, per team", () => {
  const kept = dropStale(
    [
      spot({ name: "Old", slot: "QB", acquired: new Date("2026-09-01") }),
      spot({ name: "New", slot: "QB", acquired: new Date("2026-12-01") }),
      spot({ manager: "Dillon", name: "Theirs", slot: "QB" }),
    ],
    slots
  )
  expect(kept.map((s) => s.name).sort()).toEqual(["New", "Theirs"])
})

test("dropStale leaves slots with no known count alone", () => {
  const spots = [spot({ name: "A", slot: "OP" }), spot({ name: "B", slot: "OP" })]
  expect(dropStale(spots, slots)).toEqual(spots)
})

// Matching the live round to the games the rules produced: 2025 after Round 1, with Week 16 in play
const bracket16 = buildBracket(seeds2025, upTo(15), weeks2025)
const ladder16 = buildLadder(seeds2025, upTo(15), weeks2025)
const liveGame = (a: string, b: string, week = 16) => ({
  week,
  winner: null,
  a: { manager: a, points: 0, projected: 0, left: 9, win: null, starters: [] },
  b: { manager: b, points: 0, projected: 0, left: 9, win: null, starters: [] },
})
const roundOf = (...games: ReturnType<typeof liveGame>[]) => Object.fromEntries(games.map((g) => [pairKey(g.a.manager, g.b.manager), g]))

test("matchLive keeps games the bracket and the ladder have that week, and drops any other pairing", () => {
  const ladderGame = ladder16.weeks.find((w) => w.week === 16)!.games[0]
  const live = roundOf(
    liveGame("Whieldon", "Robert"),
    liveGame(ladderGame.a.manager!, ladderGame.b.manager!),
    liveGame("Andy", "Logan") // not a Week 16 pairing
  )
  expect(Object.keys(matchLive(bracket16, ladder16, live)).sort()).toEqual(
    [pairKey("Whieldon", "Robert"), pairKey(ladderGame.a.manager!, ladderGame.b.manager!)].sort()
  )
})

test("matchLive drops a real pairing from a different week", () => {
  expect(matchLive(bracket16, ladder16, roundOf(liveGame("Whieldon", "Robert", 17)))).toEqual({})
})

// ESPN's own win probability for each side, from its matchup feed
test("each team carries ESPN's win probability, or null when ESPN has none", () => {
  const r = liveRound([game({ homeWin: 0.4, awayWin: 0.6 })], [], now)
  const g = r[pairKey("Logan", "Dillon")]
  expect([g.a.win, g.b.win]).toEqual([0.4, 0.6])
  expect(liveRound([game()], [], now)[pairKey("Logan", "Dillon")].a.win).toBeNull()
})

test("winLine names the favourite and their chance, rounded to a whole percent", () => {
  expect(winLine(liveRound([game({ homeWin: 0.4, awayWin: 0.6 })], [], now)[pairKey("Logan", "Dillon")])).toBe("Dillon 60% to win")
  expect(winLine(liveRound([game({ homeWin: 0.537, awayWin: 0.463 })], [], now)[pairKey("Logan", "Dillon")])).toBe("Logan 54% to win")
})

test("winLine calls an even game a toss-up, and gives nothing without ESPN's numbers", () => {
  expect(winLine(liveRound([game({ homeWin: 0.5, awayWin: 0.5 })], [], now)[pairKey("Logan", "Dillon")])).toBe("Toss-up")
  expect(winLine(liveRound([game()], [], now)[pairKey("Logan", "Dillon")])).toBeNull()
})

test("winPct gives one team's chance as a whole percent, or null without ESPN's numbers", () => {
  const g = liveRound([game({ homeWin: 0.537, awayWin: 0.463 })], [], now)[pairKey("Logan", "Dillon")]
  expect([winPct(g.a), winPct(g.b)]).toEqual(["54%", "46%"])
  expect(winPct(liveRound([game()], [], now)[pairKey("Logan", "Dillon")].a)).toBeNull()
})

// Review fixes: when a starter counts as done
test("a game 3.5 hours past kickoff counts as done before ESPN makes its stats official", () => {
  const ended = new Date(now.getTime() - 4 * 3600 * 1000)
  const r = liveRound([game()], [spot({ slot: "QB", kickoff: ended, official: false, points: 5, projected: 15 })], now)
  const a = r[pairKey("Logan", "Dillon")].a
  expect(a.starters[0].status).toBe("done")
  expect(a.left).toBe(0)
})

test("a starter ESPN gave no NFL team (and so no game) is still to play, not done", () => {
  const r = liveRound([game()], [spot({ slot: "RB", hasTeam: false, kickoff: null, points: null, projected: 12 })], now)
  const a = r[pairKey("Logan", "Dillon")].a
  expect(a.starters[0].status).toBe("to play")
  expect(a.left).toBe(1)
})

// Review fix: ESPN's win probabilities are read on their own, so a bad read can't hold the bracket back
const odds = (over: Partial<LiveOdds> = {}): LiveOdds => ({
  week_no: 16, home: "Logan", away: "Dillon", homeWin: null, awayWin: null, homeProjected: null, awayProjected: null, ...over,
})

test("withLiveOdds matches each game by week and teams, whichever way round they're listed", () => {
  const [m] = withLiveOdds([game()], [odds({ home: "Dillon", away: "Logan", homeWin: 0.7, awayWin: 0.3, homeProjected: 120.5, awayProjected: 99.25 })])
  expect([m.home, m.homeWin, m.homeProjected, m.away, m.awayWin, m.awayProjected]).toEqual(["Logan", 0.3, 99.25, "Dillon", 0.7, 120.5])
})

// ESPN's live projection allows for how far into his game each player is; ours can't (2026 W15:
// Brady 106.77 v Ethan 98.46 by ours, 100.25 v 103.53 by ESPN, which made its 39% look wrong)
test("a team's projected total is ESPN's own live projection when the feed has one", () => {
  const spots = [spot({ slot: "TE", kickoff: before, points: 0, projected: 15.21 })]
  const r = liveRound([game({ homeProjected: 100.24872567, awayProjected: null })], spots, now)[pairKey("Logan", "Dillon")]
  expect([r.a.projected, r.b.projected]).toEqual([100.25, null])
})

test("withLiveOdds leaves a game with no match, or from another week, without them", () => {
  const out = withLiveOdds([game(), game({ home: "Max", away: "Andy" })], [odds({ week_no: 15, homeWin: 0.6, awayWin: 0.4, homeProjected: 110 })])
  expect(out.map((m) => [m.homeWin ?? null, m.awayWin ?? null, m.homeProjected ?? null])).toEqual([[null, null, null], [null, null, null]])
})
