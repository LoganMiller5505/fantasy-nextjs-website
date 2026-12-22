import type { Espn } from "@/lib/espn"
import { pts, type RosterBase } from "@/app/statistics/_lib/espn/base"
import { draftExtremes, skillPicks, type DraftPickRow } from "@/app/statistics/_lib/espn/draft"
import { tradeExtremes, tradeLedger, type TradeSideRow } from "@/app/statistics/_lib/espn/moves"
import { projectedUpsets } from "@/app/statistics/_lib/espn/projections"
import { playerGames } from "@/app/statistics/_lib/espn/scoring"
import { groupBy, round, sum } from "@/app/statistics/_lib/stats"

// A finished season's story from ESPN, for the home page once the season is over: six league-wide
// awards (on the field, then the draft and trades, so they fill the grid's rows evenly), and each
// team's own season. Everything comes from the same calculations as the
// stats tabs, scoped to the season, so each award matches the tab it links to.

export type Award = { title: string; manager: string; headline: string; detail: string; href: string }
export type TeamStory = {
  mvp: { name: string; position: string; points: number } | null
  bestPick: DraftPickRow | null
  worstPick: DraftPickRow | null
  bestTrade: TradeSideRow | null
}
export type SeasonStory = { awards: Award[]; byTeam: Record<string, TeamStory> }

// Each team's top starter of the season, by points in its lineup
function mvps(base: RosterBase, year: number) {
  const out = new Map<string, NonNullable<TeamStory["mvp"]>>()
  for (const [manager, mine] of groupBy(base.starts.filter((s) => s.year === year), (s) => s.manager)) {
    const [id, spots] = [...groupBy(mine, (s) => s.player_id)].sort(([, a], [, b]) => sum(b.map(pts)) - sum(a.map(pts)))[0]
    out.set(manager, { name: base.name(id), position: base.position(id), points: round(sum(spots.map(pts)), 1) })
  }
  return out
}

export function seasonStory(espn: Espn, base: RosterBase, year: number): SeasonStory {
  const href = (tab: string) => `/statistics/${tab}?season=${year}`
  const teamMvps = mvps(base, year)
  const picks = skillPicks(espn, base, year)
  const trades = tradeExtremes(tradeLedger(espn, base, year), Infinity).best

  const awards: (Award | null)[] = []
  const topMvp = [...teamMvps].sort(([, a], [, b]) => b.points - a.points)[0]
  awards.push(topMvp && { title: "Player MVP", manager: topMvp[0], headline: topMvp[1].name, detail: `${topMvp[1].points} pts for ${topMvp[0]}`, href: href("scoring") })
  const game = playerGames(base, year, 1)[0]
  awards.push(game && { title: "Biggest player game", manager: game.manager, headline: `${game.name} · ${game.points}`, detail: game.week, href: href("scoring") })
  const upset = projectedUpsets(base, year, 1)[0]
  awards.push(
    upset && { title: "Biggest upset", manager: upset.winner, headline: `${upset.winner} over ${upset.loser}`, detail: `projected ${upset.gap} behind, ${upset.short}`, href: href("luck") }
  )
  const draft = draftExtremes(espn, base, year, 1).season
  const pick = (title: string, p: DraftPickRow | undefined): Award | null =>
    p ? { title, manager: p.manager, headline: p.short, detail: `Round ${p.round}, finished ${p.position}${p.finished}`, href: href("draft") } : null
  awards.push(pick("Draft steal", draft.steals[0]), pick("Draft bust", draft.busts[0]))
  const trade = trades[0]
  awards.push(
    trade && { title: "Best trade", manager: trade.manager, headline: `+${trade.margin} pts`, detail: `with ${trade.partners.join(" and ")}, ${trade.week}`, href: href("draft") }
  )

  const managers = new Set([...espn.teams.filter((t) => t.year === year).map((t) => t.manager), ...teamMvps.keys()])
  const byTeam = Object.fromEntries(
    [...managers].map((manager) => {
      const mine = picks.filter((p) => p.manager === manager).sort((a, b) => b.value - a.value)
      return [
        manager,
        {
          mvp: teamMvps.get(manager) ?? null,
          bestPick: mine[0] ?? null,
          worstPick: mine.length > 1 ? mine.at(-1)! : null,
          bestTrade: trades.find((t) => t.manager === manager) ?? null,
        } satisfies TeamStory,
      ]
    })
  )
  return { awards: awards.filter((a): a is Award => a != null), byTeam }
}
