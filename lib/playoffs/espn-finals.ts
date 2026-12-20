import type { Game, League } from "@/lib/league"

// Filling the playoffs in from ESPN. The Sheet is uploaded once a week, but ESPN (synced every few
// hours) has each playoff game's final score days earlier, and the two have always agreed. So a
// playoff week the Sheet hasn't uploaded yet is added from ESPN once every one of ESPN's games that
// week is final, and the bracket, loser's bracket and phase move on without waiting. Weeks are filled
// whole, never game by game, and a week the Sheet has any row for is the Sheet's.

// One ESPN game. `away` is null for a bye; a team that doesn't map to a manager is null too.
// While the game is on, `homeWin`/`awayWin` are ESPN's own win probabilities (0-1) and
// `homeProjected`/`awayProjected` its own live projected totals, when it has them.
export type EspnMatchup = {
  year: number
  week_no: number
  home: string | null
  away: string | null
  homePoints: number | null
  awayPoints: number | null
  final: boolean
  homeWin?: number | null
  awayWin?: number | null
  homeProjected?: number | null
  awayProjected?: number | null
}

// The Sheet-shaped rows (both sides of every game) for `year`'s playoff weeks that ESPN has finished
// and the Sheet doesn't have yet
export function espnFinals(matchups: EspnMatchup[], league: League, year: number): Game[] {
  const uploaded = new Set(league.games.filter((g) => g.year === year).map((g) => g.week_no))
  const playoff = league.weeks.filter((w) => w.year === year && w.is_playoff && !uploaded.has(w.week_no))
  return playoff.flatMap(({ week_no }) => {
    const rows = matchups.filter((m) => m.year === year && m.week_no === week_no)
    const games = rows.filter((m) => m.away !== null || m.home === null)
    const ready =
      games.length > 0 &&
      games.every((m) => m.final && m.home !== null && m.away !== null && m.homePoints !== null && m.awayPoints !== null)
    if (!ready) return []
    return games.flatMap((m) => [
      { year, week_no, manager: m.home!, opponent: m.away!, points: m.homePoints },
      { year, week_no, manager: m.away!, opponent: m.home!, points: m.awayPoints },
    ])
  })
}

export function withEspnFinals(league: League, rows: Game[]): League {
  return rows.length ? { ...league, games: [...league.games, ...rows] } : league
}
