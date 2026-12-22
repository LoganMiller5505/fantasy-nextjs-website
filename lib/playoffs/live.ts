import { GROUPS } from "@/app/statistics/_lib/espn/base"
import type { EspnMatchup } from "./espn-finals"
import { pairKey, type Decided } from "./pairs"
import type { Bracket, Ladder, Matchup } from "./types"

export { pairKey, type Decided } from "./pairs"

// The playoff round being played, from ESPN, for the home page to show before the week is over: each
// team's points so far, where they're headed and who's still to play. ESPN's game totals stay at 0
// until the week ends, so the points are the starters' own, added up.

// One starter that week, with his NFL game's kickoff and whether its stats are official. Both are
// null/false when his team has no game (a bye). `hasTeam` and `acquired` only matter for telling a
// left-over row from a real starter (dropStale).
export type LiveSpot = {
  manager: string
  name: string
  slot: string
  points: number | null
  projected: number | null
  kickoff: Date | null
  official: boolean
  hasTeam: boolean // ESPN gave him an NFL team that week
  acquired: Date | null
}
export type LiveStatus = "done" | "playing" | "to play"
export type LiveStarter = { name: string; slot: string; points: number | null; projected: number | null; status: LiveStatus }
// win and projected: ESPN's probability (0-1) that this team wins and its live projected total, null
// when ESPN has none
export type LiveTeam = { manager: string; points: number; projected: number | null; left: number; win: number | null; starters: LiveStarter[] }
// winner: set once the game is decided (decide), before ESPN makes the week final
export type LiveGame = { week: number; a: LiveTeam; b: LiveTeam; winner: string | null }
// Keyed by pairKey of the two managers
export type LiveRound = Record<string, LiveGame>

// One game's live numbers from ESPN's matchup feed, read apart from the games themselves: each side's
// win probability and live projected total
export type LiveOdds = {
  week_no: number
  home: string
  away: string
  homeWin: number | null
  awayWin: number | null
  homeProjected: number | null
  awayProjected: number | null
}

// `matchups` with ESPN's live numbers attached, matched on week and the two managers (either way
// round). A game with no match gets none.
export function withLiveOdds(matchups: EspnMatchup[], odds: LiveOdds[]): EspnMatchup[] {
  const byGame = new Map(odds.map((o) => [`${o.week_no}:${pairKey(o.home, o.away)}`, o]))
  return matchups.map((m) => {
    const o = m.home && m.away ? byGame.get(`${m.week_no}:${pairKey(m.home, m.away)}`) : undefined
    if (!o) return { ...m, homeWin: null, awayWin: null, homeProjected: null, awayProjected: null }
    const [home, away] = o.home === m.home ? (["home", "away"] as const) : (["away", "home"] as const)
    return { ...m, homeWin: o[`${home}Win`], awayWin: o[`${away}Win`], homeProjected: o[`${home}Projected`], awayProjected: o[`${away}Projected`] }
  })
}

const round2 = (x: number) => Math.round(x * 100) / 100
const slotOrder = (slot: string) => {
  const i = (GROUPS as readonly string[]).indexOf(slot)
  return i === -1 ? GROUPS.length : i
}

// How long after kickoff an NFL game is taken to be over. ESPN can take a day to make a game's stats
// official, and a starter whose game has ended shouldn't count as still to play until then.
export const GAME_HOURS = 3.5

// A starter with no game that week (his team's bye) is done. One ESPN gave no NFL team at all has no
// kickoff either, but that's ESPN missing data (whole weeks of it have come through that way), so he's
// still to play.
function status(s: LiveSpot, now: Date): LiveStatus {
  if (s.official) return "done"
  if (s.kickoff == null) return s.hasTeam ? "done" : "to play"
  if (s.kickoff.getTime() + GAME_HOURS * 3600 * 1000 <= now.getTime()) return "done"
  return s.kickoff <= now ? "playing" : "to play"
}

// How long after kickoff a starter's NFL game is taken to be safely over for deciding a game early:
// longer than GAME_HOURS, so a long weather delay can't settle a game while a player is still on the
// field
export const SETTLED_HOURS = 5

// A starter whose points can't change any more: his stats are official, his team has no game that
// week (a bye), or his game kicked off long enough ago. One ESPN gave no NFL team isn't.
function settled(s: LiveSpot, now: Date): boolean {
  if (s.official) return true
  if (s.kickoff == null) return s.hasTeam
  return s.kickoff.getTime() + SETTLED_HOURS * 3600 * 1000 <= now.getTime()
}

// Who won a game before ESPN makes the week final: ESPN's points once it has (final), otherwise the
// starters' points once every starter on both teams is settled. A tie is never decided.
function decide(m: EspnMatchup, a: LiveTeam, b: LiveTeam, spots: LiveSpot[], now: Date): string | null {
  const pick = (x: number | null, y: number | null) => (x == null || y == null || x === y ? null : x > y ? a.manager : b.manager)
  if (m.final) return pick(m.homePoints, m.awayPoints)
  const mine = spots.filter((s) => s.manager === a.manager || s.manager === b.manager)
  const both = [a.manager, b.manager].every((t) => mine.some((s) => s.manager === t))
  return both && mine.every((s) => settled(s, now)) ? pick(a.points, b.points) : null
}

// `espn` is ESPN's own win probability and live projected total for the team, when the feed has them
function team(manager: string, espn: { win?: number | null; projected?: number | null }, spots: LiveSpot[], now: Date): LiveTeam {
  const starters = spots
    .filter((s) => s.manager === manager)
    .map((s) => ({ name: s.name, slot: s.slot, points: s.points, projected: s.projected, status: status(s, now) }))
    .sort((x, y) => slotOrder(x.slot) - slotOrder(y.slot))
  return {
    manager,
    points: round2(starters.reduce((t, s) => t + (s.points ?? 0), 0)),
    projected: espn.projected == null ? null : round2(espn.projected),
    left: starters.filter((s) => s.status !== "done").length,
    win: espn.win ?? null,
    starters,
  }
}

// One team's chance of winning, by ESPN: "54%", null without its number
export const winPct = (t: LiveTeam) => (t.win == null ? null : `${Math.round(t.win * 100)}%`)

// ESPN's call on a live game: "Dillon 60% to win", "Toss-up" when it's even, null without its numbers
export function winLine(game: LiveGame): string | null {
  const { a, b } = game
  if (a.win == null || b.win == null) return null
  if (Math.round(a.win * 100) === Math.round(b.win * 100)) return "Toss-up"
  const fav = a.win > b.win ? a : b
  return `${fav.manager} ${winPct(fav)} to win`
}

// ESPN keeps a starter's row after he's dropped mid-week, so a slot can show more players than the
// lineup holds. Where a team's slot is over its count (`slots`, from the league's roster rules), keep
// the rows with an NFL team first, then the latest-added. Slots within their count are left alone:
// some weeks ESPN gives no starter an NFL team at all.
export function dropStale(spots: LiveSpot[], slots: Record<string, number>): LiveSpot[] {
  const drop = new Set<LiveSpot>()
  const groups = new Map<string, LiveSpot[]>()
  for (const s of spots) groups.set(`${s.manager}|${s.slot}`, [...(groups.get(`${s.manager}|${s.slot}`) ?? []), s])
  for (const group of groups.values()) {
    const count = slots[group[0].slot]
    if (count == null || group.length <= count) continue
    const ranked = [...group].sort(
      (x, y) => Number(y.hasTeam) - Number(x.hasTeam) || (y.acquired?.getTime() ?? 0) - (x.acquired?.getTime() ?? 0)
    )
    for (const s of ranked.slice(count)) drop.add(s)
  }
  return spots.filter((s) => !drop.has(s))
}

// The games among `matchups` (byes and games with an unmapped team left out), with the week's starters
// and the winner of any game that's decided. A final game is kept too: ESPN can finish a week's games
// one by one, and until the whole week is final (espnFinals) it moves its winner on from here.
export function liveRound(matchups: EspnMatchup[], spots: LiveSpot[], now: Date): LiveRound {
  return Object.fromEntries(
    matchups
      .filter((m) => m.home && m.away)
      .map((m) => {
        const a = team(m.home!, { win: m.homeWin, projected: m.homeProjected }, spots, now)
        const b = team(m.away!, { win: m.awayWin, projected: m.awayProjected }, spots, now)
        return [pairKey(m.home!, m.away!), { week: m.week_no, a, b, winner: decide(m, a, b, spots, now) }]
      })
  )
}

// The live round's decided games, for moving their winners on in the bracket and the loser's bracket
export function decidedGames(live: LiveRound | null | undefined): Decided[] {
  return Object.values(live ?? {}).flatMap((g) =>
    g.winner ? [{ week: g.week, winner: g.winner, loser: g.winner === g.a.manager ? g.b.manager : g.a.manager }] : []
  )
}

// The live games that are games the rules produced for their week, in the bracket or the loser's
// bracket. Any other pairing is left out, so the page never shows a game the rules didn't make.
export function matchLive(bracket: Bracket, ladder: Ladder, live: LiveRound): LiveRound {
  const known = new Set(
    [...bracket.rounds.map((r) => ({ week: r.week, games: r.games })), ...ladder.weeks]
      .flatMap(({ week, games }) => games.map((g: Matchup) => (g.a.manager && g.b.manager ? `${week}:${pairKey(g.a.manager, g.b.manager)}` : null)))
      .filter((k): k is string => k !== null)
  )
  const kept: LiveRound = {}
  for (const [key, game] of Object.entries(live)) {
    if (known.has(`${game.week}:${key}`)) kept[key] = game
    else console.warn("Live game not in the bracket or the loser's bracket, left out:", key)
  }
  return kept
}
