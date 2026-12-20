import {
  draftTab,
  espnContext,
  lineupsTab,
  luckAdditions,
  managerAdditions,
  recordsAdditions,
  scoringAdditions,
  seasonAdditions,
} from "../_lib/espn/additions"
import { parseScope } from "../_lib/scope"
import { PreviewView } from "../_sections/preview"

// Every ESPN-based addition to the statistics pages in one place, each also on its own tab.
// Reached by URL only.
export default async function PreviewPage({ searchParams }: { searchParams: Promise<{ season?: string | string[] }> }) {
  const ctx = await espnContext()

  return (
    <PreviewView
      initialScope={parseScope((await searchParams).season, ctx.scopes, ctx.stats.current)}
      scopes={ctx.scopes}
      season={seasonAdditions(ctx)}
      luck={luckAdditions(ctx)}
      lineups={lineupsTab(ctx)}
      scoring={scoringAdditions(ctx)}
      draft={draftTab(ctx)}
      managers={managerAdditions(ctx)}
      records={recordsAdditions(ctx)}
    />
  )
}
