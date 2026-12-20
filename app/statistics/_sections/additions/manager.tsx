"use client"

import { Panel, Section, SimpleTable, fmt } from "../../_components/ui"
import type { ManagerAdditionsData } from "../../_lib/espn/additions"
import type { DraftPickRow } from "../../_lib/espn/draft"

const pick = (p: DraftPickRow) => [`${p.year} ${p.round}.${String(p.round_pick).padStart(2, "0")}`, p.name, `${p.position}${p.drafted} → ${p.position}${p.finished}`, p.value > 0 ? `+${p.value}` : String(p.value)]

// One manager's players and drafts, from ESPN: their best players, how they draft, and their
// best and worst picks
export function ManagerAdditions({ manager, data }: { manager: string; data: ManagerAdditionsData }) {
  const { mvps, bestPicks, worstPicks, habits } = data
  return (
    <Section title="Players and drafts" description="From ESPN's lineups and drafts.">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="All-time MVPs" description="The players who've scored the most in their lineup, regular season.">
          <SimpleTable
            head={["Player", "Pts", "Starts", "Seasons"]}
            align={["left", "right", "right", "left"]}
            rows={mvps.map((p) => [`${p.name} (${p.position})`, fmt(p.points, 1), p.starts, p.seasons])}
          />
        </Panel>
        {habits && (
          <Panel title="Draft habits" description="Their averages against the league's, from the Draft & moves tab.">
            <SimpleTable
              head={["Habit", manager, "League"]}
              align={["left", "right", "right"]}
              rows={habits.columns.map((c, i) => [c, habits.values[i] == null ? "—" : fmt(habits.values[i]!, 1), fmt(habits.average[i], 1)])}
            />
          </Panel>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Best draft picks" description="By where he was taken at his position against where he finished. Kickers and defenses left out.">
          <SimpleTable head={["Pick", "Player", "Drafted → finished", "Value"]} align={["left", "left", "left", "right"]} rows={bestPicks.map(pick)} />
        </Panel>
        <Panel title="Worst draft picks" description="By the same measure, worst first.">
          <SimpleTable head={["Pick", "Player", "Drafted → finished", "Value"]} align={["left", "left", "left", "right"]} rows={worstPicks.map(pick)} />
        </Panel>
      </div>
    </Section>
  )
}
