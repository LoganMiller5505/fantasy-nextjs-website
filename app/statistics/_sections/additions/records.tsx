"use client"

import { Panel, Section, SimpleTable, StatTile, fmt } from "../../_components/ui"
import type { RecordsAdditionsData } from "../../_lib/espn/additions"
import type { RecordTile } from "../../_lib/espn/records"

function Tiles({ tiles }: { tiles: RecordTile[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {tiles.map((t) => (
      <StatTile key={t.label} {...t} />
    ))}
    </div>
  )
}

// Records only ESPN's data can set: single weeks by players and lineups
export function RecordsAdditions({ data, highlighted }: { data: RecordsAdditionsData; highlighted: string | null }) {
  const { tiles, games } = data
  return (
    <Section title="Players and lineups" description="All-time, from ESPN's lineups. Lineup records are regular season; player games count every week.">
      <Tiles tiles={tiles} />
      <Panel title="Top 10 player games" description="The best single weeks by a starter, playoffs included.">
        <SimpleTable
          head={["Week", "Manager", "Player", "Pts", "Projected"]}
          align={["left", "left", "left", "right", "right"]}
          highlight={(i) => games[i].manager === highlighted}
          rows={games.map((g) => [`${g.year} ${g.week}`, g.manager, `${g.name} (${g.position})`, fmt(g.points, 1), g.projected == null ? "—" : fmt(g.projected, 1)])}
        />
      </Panel>
    </Section>
  )
}
