"use client"

import * as React from "react"
import Link from "next/link"
import { HighlightPicker, useHighlight } from "../_components/highlight"
import { ScopeToggle, Toolbar, useScope } from "../_components/scope"
import { Picker, Section } from "../_components/ui"
import type {
  DraftTabData,
  LineupsTabData,
  LuckAdditionsData,
  ManagerAdditionsData,
  RecordsAdditionsData,
  ScoringAdditionsData,
  SeasonAdditionsData,
} from "../_lib/espn/additions"
import type { Scope } from "../_lib/stats"
import { DraftMovesSections } from "./additions/draft-moves"
import { LineupsSections } from "./additions/lineups"
import { BiggestUpsets } from "./additions/luck"
import { ManagerAdditions } from "./additions/manager"
import { RecordsAdditions } from "./additions/records"
import { ScoringAdditions } from "./additions/scoring"
import { SeasonAdditions } from "./additions/season"

// One tab's additions, under the tab's name and a link to see them in place
function Group({ id, tab, href, note, children }: { id: string; tab: string; href: string; note?: string; children: React.ReactNode }) {
  return (
    <div id={id} className="grid scroll-mt-28 grid-cols-[minmax(0,1fr)] gap-6 border-t pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{tab} tab</p>
        <Link href={href} className="text-sm underline-offset-2 hover:underline">
          See it on the {tab} tab →
        </Link>
        {note && <p className="text-muted-foreground w-full text-sm">{note}</p>}
      </div>
      {children}
    </div>
  )
}

// Every ESPN-based addition to the statistics pages in one place, grouped by the tab it lives on
export function PreviewView({
  initialScope,
  scopes,
  season,
  luck,
  lineups,
  scoring,
  draft,
  managers,
  records,
}: {
  initialScope: Scope
  scopes: Scope[]
  season: SeasonAdditionsData
  luck: Record<string, LuckAdditionsData>
  lineups: Record<string, LineupsTabData>
  scoring: Record<string, ScoringAdditionsData>
  draft: DraftTabData
  managers: Record<string, ManagerAdditionsData>
  records: RecordsAdditionsData
}) {
  const [scope, setScope] = useScope(initialScope)
  const key = String(scope)
  const everyone = Object.keys(managers).sort()
  const [highlighted, setHighlighted] = useHighlight(everyone)
  const [picked, setPicked] = React.useState<string | null>(null)
  const manager = picked ?? highlighted ?? everyone[0]
  // Season-tab additions are one season's: all-time shows the latest
  const year = scope === "all" ? Math.max(...Object.keys(season.honours).map(Number)) : scope
  const unscoped = "This tab doesn't have a season choice, so this ignores the one above."
  const groups = [
    ["season", "Season"],
    ["luck", "Luck"],
    ["lineups", "Lineups"],
    ["scoring", "Scoring"],
    ["draft", "Draft & moves"],
    ["managers", "Managers"],
    ["records", "Records"],
  ] as const

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <Toolbar>
        <ScopeToggle value={scope} options={scopes} onChange={setScope} />
        <HighlightPicker managers={everyone} value={highlighted} onChange={setHighlighted} end />
      </Toolbar>
      <div className="grid max-w-prose gap-2 text-sm">
        <p>
          Everything the statistics pages get from ESPN&apos;s own data (rosters, lineups, projections, the draft and transactions), gathered in one place.
          Each part also appears on its own tab; the links go there.
        </p>
        <nav aria-label="Jump to a tab's additions" className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1">
          {groups.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="underline-offset-2 hover:text-foreground hover:underline">
              {label}
            </a>
          ))}
        </nav>
      </div>

      <Group id="season" tab="Season" href={`/statistics?season=${year}`} note={scope === "all" ? `Season additions are one season's, so this is ${year}.` : undefined}>
        <Section title="Week by week">
          <SeasonAdditions honours={season.honours[year] ?? []} highlighted={highlighted} />
        </Section>
      </Group>
      <Group id="luck" tab="Luck" href={`/statistics/luck?season=${scope}`} note="At the end of the Luck section.">
        <Section title="Luck">
          <BiggestUpsets upsets={luck[key]} scope={scope} highlighted={highlighted} />
        </Section>
      </Group>
      <Group id="lineups" tab="Lineups" href={`/statistics/lineups?season=${scope}`} note="The whole tab is new.">
        <LineupsSections data={lineups[key]} scope={scope} highlighted={highlighted} />
      </Group>
      <Group id="scoring" tab="Scoring" href={`/statistics/scoring?season=${scope}`}>
        <ScoringAdditions data={scoring[key]} scope={scope} highlighted={highlighted} />
      </Group>
      <Group id="draft" tab="Draft & moves" href={`/statistics/draft?season=${scope}`} note="The whole tab is new.">
        <DraftMovesSections data={draft} scope={scope} highlighted={highlighted} />
      </Group>
      <Group id="managers" tab="Managers" href={`/statistics/managers/${encodeURIComponent(manager)}`} note={`${unscoped} On the site it's on each manager's own page.`}>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-sm">Manager</span>
          <Picker label="Manager to show" size="sm" options={everyone} value={manager} onChange={setPicked} />
        </div>
        <ManagerAdditions manager={manager} data={managers[manager]} />
      </Group>
      <Group id="records" tab="Records" href="/statistics/records" note={unscoped}>
        <RecordsAdditions data={records} highlighted={highlighted} />
      </Group>
    </div>
  )
}
