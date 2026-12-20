"use client"

import { HeatTable, Panel, diverging, fmt } from "../_components/ui"
import type { positionScoring } from "../_lib/espn/scoring"

// Where each lineup's points come from, by slot
export function PositionScoring({ positions, highlighted }: { positions: ReturnType<typeof positionScoring>; highlighted: string | null }) {
  // Each column's full colour is its biggest gap from the league average
  const limits = positions.columns.map((_, i) => Math.max(...positions.rows.map((r) => Math.abs(r.values[i] - positions.average[i]))))

  return (
    <Panel
      title="Points by position"
      description="Starters' points per week from each slot. Blue is above the league average for that slot, red below."
      method="From ESPN's weekly lineups: the points each starting slot scored, averaged over the regular-season weeks ESPN has closed."
    >
      <HeatTable
        corner="Manager"
        columns={positions.columns}
        highlight={(m) => m === highlighted}
        rows={positions.rows.map((r) => ({
          key: r.manager,
          label: r.manager,
          cells: r.values.map((v, i) => ({
            text: fmt(v, 1),
            ...diverging(v - positions.average[i], limits[i]),
            title: `${r.manager}'s ${positions.columns[i]}: ${fmt(v, 1)} a week (league average ${fmt(positions.average[i], 1)})`,
          })),
        }))}
      />
    </Panel>
  )
}
