"use client"

import { when } from "../../_components/scope"
import { Panel, Section, SimpleTable } from "../../_components/ui"
import type { DraftTabData } from "../../_lib/espn/additions"
import type { Scope } from "../../_lib/stats"
import { DraftBoard, DraftGrades, DraftHabits, DraftPicks } from "../draft"
import { PointSources, TradeLedger, TradeResults } from "../moves"

// How each roster was built: the draft and how it turned out, the trades since, then where the
// points came from and the players teams fought over and passed around
export function DraftMovesSections({ data, scope, highlighted }: { data: DraftTabData; scope: Scope; highlighted: string | null }) {
  // A draft is one season's: all-time shows the latest one
  const draftYear = scope === "all" ? Math.max(...Object.keys(data.drafts).map(Number)) : scope
  const { picks, grades, habits, ledger, extremes, records, sources, contested, travelers } = data.scoped[String(scope)]

  return (
    <>
      <Section title="Draft" description="Who each pick turned out to be, measured against where he finished at his position, and how each manager drafts.">
        <DraftBoard data={data.drafts[draftYear]} latestOnly={scope === "all"} />
        <DraftPicks data={picks} scope={scope} highlighted={highlighted} />
        <DraftGrades grades={grades} highlighted={highlighted} />
        <DraftHabits habits={habits} highlighted={highlighted} />
      </Section>
      <Section title="Trades" description="Every trade and what each side got out of it, the most lopsided ones, and each manager's record.">
        <TradeLedger trades={ledger} scope={scope} highlighted={highlighted} />
        <TradeResults extremes={extremes} records={records} scope={scope} highlighted={highlighted} />
      </Section>
      <Section title="Pickups" description="How much of each lineup came from the draft, trades and the waiver wire, and the players teams fought over and passed around.">
        <PointSources sources={sources} scope={scope} highlighted={highlighted} />
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Most contested players" description="Players more than one team claimed in the same week, and who got them.">
            {contested.length ? (
              <SimpleTable
                head={["Week", "Player", "Claimed by", "Went to"]}
                align={["left", "left", "left", "left"]}
                highlight={(i) => contested[i].winner === highlighted}
                rows={contested.map((c) => [when(scope, c.year, c.week), c.name, c.claimants.join(", "), c.winner ?? "Nobody"])}
              />
            ) : (
              <p className="text-muted-foreground text-sm">No player drew more than one claim in this span.</p>
            )}
          </Panel>
          <Panel title="Most-traveled players" description="Players who passed through the most rosters in one season, in the order they moved.">
            {travelers.length ? (
              <SimpleTable
                head={["Season", "Player", "Rosters"]}
                align={["left", "left", "left"]}
                highlight={(i) => highlighted != null && travelers[i].managers.includes(highlighted)}
                rows={travelers.map((t) => [t.year, `${t.name} (${t.position})`, t.managers.join(" → ")])}
              />
            ) : (
              <p className="text-muted-foreground text-sm">No player was on more than two rosters in one season here.</p>
            )}
          </Panel>
        </div>
      </Section>
    </>
  )
}
