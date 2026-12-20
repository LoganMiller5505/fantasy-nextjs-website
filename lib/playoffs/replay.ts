import { GAME_HOURS, type LiveRound, type LiveSpot, type LiveStarter, type LiveTeam } from "./live"

// Replaying a finished season's round as if it were being played, for the preview pages. ESPN keeps
// each player's final points, projection and kickoff, but no snapshots from during the games and no
// win probabilities for past seasons. So a replay stops the clock at a fixed moment of the week's
// Sunday, shows final points for games over by then and nothing yet for the rest, and estimates where
// each side is headed and its chance, the way ESPN's live numbers behave. Live games use ESPN's own
// numbers only; these estimates are for replays.

// How much a starter's final score spreads around his projection, as a multiple of √projection. Real
// misses run about 2.1√p (2024-2026 starters), but ESPN's live probabilities are more cautious: 4.5√p
// reproduced all five of its 2026 Week 15 numbers to within 0.01.
const SPREAD = 4.5

const round2 = (x: number) => Math.round(x * 100) / 100

// The standard normal distribution's CDF (Abramowitz-Stegun 7.1.26, accurate to ~1e-7)
function phi(z: number): number {
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2
}

// What a starter adds to his team's estimated total: his points once his game is over, the better of
// his points and his projection while it's on, his projection before it starts
function headedFor(s: LiveStarter): number {
  if (s.status === "done") return s.points ?? 0
  if (s.status === "playing") return Math.max(s.points ?? 0, s.projected ?? 0)
  return s.projected ?? 0
}
const estimateProjected = (t: LiveTeam) => round2(t.starters.reduce((total, s) => total + headedFor(s), 0))

// Each side's chance of winning, from where they're headed and how much is still to play: every
// starter not done adds spread in proportion to his projection
export function estimateWin(a: LiveTeam, b: LiveTeam): [number, number] {
  const spread = (t: LiveTeam) =>
    t.starters.filter((s) => s.status !== "done").reduce((v, s) => v + SPREAD * SPREAD * Math.max(s.projected ?? 0, 1), 0)
  const variance = spread(a) + spread(b)
  const lead = (a.projected ?? estimateProjected(a)) - (b.projected ?? estimateProjected(b))
  if (variance === 0) return lead > 0 ? [1, 0] : lead < 0 ? [0, 1] : [0.5, 0.5]
  const p = round2(phi(lead / Math.sqrt(variance)))
  return [p, round2(1 - p)]
}

// The replay's clock: 4:30pm ET on the Sunday the week is played (the Sunday with the most kickoffs),
// when the early games are over and the late ones under way. Playoff weeks fall in winter, so ET is
// UTC-5.
export function replayMoment(kickoffs: Date[]): Date {
  const days = new Map<string, number>()
  for (const k of kickoffs) if (k.getUTCDay() === 0) days.set(k.toISOString().slice(0, 10), (days.get(k.toISOString().slice(0, 10)) ?? 0) + 1)
  const [day] = [...days].sort(([, x], [, y]) => y - x)[0] ?? [kickoffs[0]?.toISOString().slice(0, 10)]
  return new Date(`${day}T21:30:00Z`)
}

// The week's starters as they stood at `moment`: a game over by then keeps its final points, one
// under way or still to come has none yet. A player with no game that week is left as he is.
export function atMoment(spots: LiveSpot[], moment: Date): LiveSpot[] {
  return spots.map((s) => {
    if (s.kickoff == null) return s
    const over = s.kickoff.getTime() + GAME_HOURS * 3600 * 1000 <= moment.getTime()
    return over ? { ...s, official: true } : { ...s, points: null, official: false }
  })
}

// Fills in an estimated projected total and chance wherever ESPN has none
export function withEstimates(round: LiveRound): LiveRound {
  return Object.fromEntries(
    Object.entries(round).map(([key, g]) => {
      const a = { ...g.a, projected: g.a.projected ?? estimateProjected(g.a) }
      const b = { ...g.b, projected: g.b.projected ?? estimateProjected(g.b) }
      if (a.win != null && b.win != null) return [key, { ...g, a, b }]
      const [aWin, bWin] = estimateWin(a, b)
      return [key, { ...g, a: { ...a, win: aWin }, b: { ...b, win: bWin } }]
    })
  )
}
