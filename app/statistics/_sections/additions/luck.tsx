"use client"

import { when } from "../../_components/scope"
import { Panel, SimpleTable, fmt } from "../../_components/ui"
import type { LuckAdditionsData } from "../../_lib/espn/additions"
import type { Scope } from "../../_lib/stats"

// Wins by the team ESPN's projections had losing, biggest first
export function BiggestUpsets({ upsets, scope, highlighted }: { upsets: LuckAdditionsData; scope: Scope; highlighted: string | null }) {
  return (
    <Panel
      title="Biggest upsets"
      description="Wins by the team ESPN projected to lose, by how far behind it was projected."
      method="A game's projected scores are the two lineups' ESPN projections added up, as they were set. Regular season only."
    >
      {upsets.length ? (
        <SimpleTable
          head={["Week", "Winner", "Loser", "Projected", "Final"]}
          align={["left", "left", "left", "right", "right"]}
          highlight={(i) => upsets[i].winner === highlighted || upsets[i].loser === highlighted}
          rows={upsets.map((u) => [
            when(scope, u.year, u.short),
            u.winner,
            u.loser,
            `${fmt(u.winnerProj, 1)}–${fmt(u.loserProj, 1)}`,
            `${fmt(u.winnerPts, 1)}–${fmt(u.loserPts, 1)}`,
          ])}
        />
      ) : (
        <p className="text-muted-foreground text-sm">No upsets in this span.</p>
      )}
    </Panel>
  )
}
