import "server-only"
// The ESPN-based additions to each statistics tab, built once here so a tab and the preview page
// (which gathers every addition in one place) show the same thing

import { getRosters, getStats } from "../data"
import type { Scope } from "../stats"
import { contestedPlayers, pointSources, tradeExtremes, tradeLedger, tradeRecords, travelers } from "./moves"
import { benchBlunders, lineupEfficiency, vsEspnLineup } from "./lineups"
import { draft, draftExtremes, draftGrades, draftHabits } from "./draft"
import { playerGames, positionScoring, statCategories } from "./scoring"
import { projectedUpsets } from "./projections"
import { weeklyHonours } from "./season"
import { espnGameRecords } from "./records"
import { managerEspn } from "./managers"
import { fandom, stacks } from "./games"

export async function espnContext() {
  const [stats, { espn, base }] = await Promise.all([getStats(), getRosters()])
  return { stats, espn, base, scopes: ["all", ...stats.seasons] as Scope[] }
}
type Ctx = Awaited<ReturnType<typeof espnContext>>

const byScope = <T,>(ctx: Ctx, derive: (scope: Scope) => T) => Object.fromEntries(ctx.scopes.map((s) => [s, derive(s)])) as Record<string, T>
const bySeason = <T,>(ctx: Ctx, derive: (year: number) => T) => Object.fromEntries(ctx.stats.seasons.map((y) => [y, derive(y)])) as Record<number, T>

export const seasonAdditions = (ctx: Ctx) => ({ honours: bySeason(ctx, (y) => weeklyHonours(ctx.base, y)) })

export const luckAdditions = (ctx: Ctx) => byScope(ctx, (s) => projectedUpsets(ctx.base, s))

export const lineupsTab = (ctx: Ctx) =>
  byScope(ctx, (s) => ({
    efficiency: lineupEfficiency(ctx.base, s),
    blunders: benchBlunders(ctx.base, s),
    vsEspn: vsEspnLineup(ctx.base, s),
  }))

export const scoringAdditions = (ctx: Ctx) =>
  byScope(ctx, (s) => ({
    positions: positionScoring(ctx.base, s),
    categories: statCategories(ctx.espn, ctx.base, s),
    games: playerGames(ctx.base, s),
    stacks: stacks(ctx.base, s),
    fandom: fandom(ctx.base, s),
  }))

export function draftTab(ctx: Ctx) {
  const { espn, base } = ctx
  return {
    drafts: bySeason(ctx, (y) => draft(espn, base, y)),
    scoped: byScope(ctx, (s) => {
      const ledger = tradeLedger(espn, base, s)
      return {
        picks: draftExtremes(espn, base, s),
        grades: draftGrades(espn, base, s),
        habits: draftHabits(espn, base, s),
        ledger,
        extremes: tradeExtremes(ledger),
        records: tradeRecords(ledger),
        sources: pointSources(base, s),
        contested: contestedPlayers(espn, base, s),
        travelers: travelers(base, s),
      }
    }),
  }
}

export const recordsAdditions = ({ base }: Ctx) => espnGameRecords(base)

export const managerAdditions = ({ espn, base }: Ctx) => managerEspn(espn, base)

export type SeasonAdditionsData = ReturnType<typeof seasonAdditions>
export type LuckAdditionsData = ReturnType<typeof luckAdditions>[string]
export type LineupsTabData = ReturnType<typeof lineupsTab>[string]
export type ScoringAdditionsData = ReturnType<typeof scoringAdditions>[string]
export type DraftTabData = ReturnType<typeof draftTab>
export type RecordsAdditionsData = ReturnType<typeof recordsAdditions>
export type ManagerAdditionsData = ReturnType<typeof managerAdditions>[string]
