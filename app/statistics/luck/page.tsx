import { getStats } from "../_lib/data"
import { espnContext, luckAdditions } from "../_lib/espn/additions"
import { scheduleSwap } from "../_lib/more-stats"
import { recordOdds } from "../_lib/record-odds"
import { parseScope } from "../_lib/scope"
import { luckRows, type Scope } from "../_lib/stats"
import { LuckView } from "../_sections/luck"

export default async function LuckPage({ searchParams }: { searchParams: Promise<{ season?: string | string[] }> }) {
  const [{ sides, seasons, current }, ctx] = await Promise.all([getStats(), espnContext()])
  const scopes: Scope[] = ["all", ...seasons]

  return (
    <LuckView
      initialScope={parseScope((await searchParams).season, scopes, current)}
      scopes={scopes}
      bySeason={Object.fromEntries(scopes.map((s) => [s, luckRows(sides, s)]))}
      swaps={Object.fromEntries(seasons.map((y) => [y, scheduleSwap(sides, y)]))}
      espn={luckAdditions(ctx)}
      // The game-by-game log is only shown for one season at a time, so a career's is left out
      oddsBySeason={Object.fromEntries(
        scopes.map((s) => [s, recordOdds(sides, s).map((r) => (s === "all" ? { ...r, log: [] } : r))])
      )}
    />
  )
}
