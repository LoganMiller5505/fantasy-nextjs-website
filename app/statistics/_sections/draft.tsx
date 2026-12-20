"use client"

import * as React from "react"
import { createColumnHelper } from "@tanstack/react-table"
import { DataTable } from "../_components/data-table"
import { type DataTableFeatures } from "../_components/data-table-features"
import { Segmented } from "../_components/scope"
import { SortableHeader, numeric } from "../_components/table-helpers"
import { HeatTable, ManagerLink, Panel, SimpleTable, diverging, fmt } from "../_components/ui"
import type { DraftGradeRow, DraftMeasure, DraftPickRow, draft, draftExtremes, draftHabits } from "../_lib/espn/draft"
import type { Scope } from "../_lib/stats"

export type DraftData = ReturnType<typeof draft>

// A board cell is fully tinted this many places above or below its draft slot
const VALUE_LIMIT = 20

export const slot = (p: DraftPickRow) => `${p.round}.${String(p.round_pick).padStart(2, "0")}`

const signed = (x: number) => (x > 0 ? `+${x.toFixed(1)}` : x.toFixed(1))
const none = <p className="text-muted-foreground text-sm">Nothing in this span.</p>

// `latestOnly`: the page is showing all-time, so this shows the latest draft instead
export function DraftBoard({ data, latestOnly }: { data: DraftData | undefined; latestOnly: boolean }) {
  if (!data?.rounds.length) {
    return (
      <Panel title="Draft board">
        <p className="text-muted-foreground text-sm">ESPN has no draft for this season.</p>
      </Panel>
    )
  }
  const { year, order, rounds } = data

  return (
    <Panel
      title={`Draft board · ${year}`}
      description={`${latestOnly ? `Each draft is one season's, so this is ${year}; pick a season above to see another. ` : ""}Every pick by round and team. Blue finished above where he was taken at his position, red below.`}
      method={`A pick's value is where he was taken among his position (the 5th RB off the board is RB5) less where he finished among every player at that position in full-season points, whoever had him. Full strength is ${VALUE_LIMIT} places either way.`}
    >
      <HeatTable
        corner="Round ↓  Team →"
        columns={order}
        rows={rounds.map((r) => ({
          key: `Round ${r.round}`,
          label: `R${r.round}`,
          cells: r.picks.map((p) =>
            p
              ? {
                  text: p.short,
                  ...diverging(p.value, VALUE_LIMIT),
                  title: `${slot(p)} ${p.name} (${p.position}), ${p.manager}: drafted ${p.position}${p.drafted}, finished ${p.position}${p.finished} with ${fmt(p.points, 1)} points (${fmt(p.forTeam, 1)} in ${p.manager}'s lineup)`,
                }
              : { text: "", t: null }
          ),
        }))}
      />
    </Panel>
  )
}

type End = "Steals" | "Busts"
const ENDS: End[] = ["Steals", "Busts"]
const MEASURES: DraftMeasure[] = ["season", "lineup"]
const measureLabel = (m: DraftMeasure) => (m === "season" ? "Full season" : "In lineup")

export function DraftPicks({ data, scope, highlighted }: { data: ReturnType<typeof draftExtremes>; scope: Scope; highlighted: string | null }) {
  const [end, setEnd] = React.useState<End>("Steals")
  const [measure, setMeasure] = React.useState<DraftMeasure>("season")
  const picks = data[measure][end === "Steals" ? "steals" : "busts"]
  const pickYear = (p: DraftPickRow) => (scope === "all" ? `${p.year} ` : "")

  return (
    <Panel
      title={end === "Steals" ? "Draft steals" : "Draft busts"}
      description={
        measure === "season"
          ? "Picks against where they finished at their position in full-season points, whoever had them."
          : "Picks against where they ranked among their position's draftees in points for the lineup that drafted them."
      }
      method="A pick's value is where he was taken among his position (the 5th RB off the board is RB5) less where he finished. Full season ranks him among every player at his position; In lineup ranks him among that draft's picks at his position by points as a starter for his drafter, so a steal who was cut early doesn't count. Busts come from the first half of the draft. Kickers and defenses are left out."
      controls={
        <>
          <Segmented label="Steals or busts" size="sm" options={ENDS} value={end} onChange={setEnd} />
          <Segmented label="Measured by" size="sm" options={MEASURES} value={measure} onChange={setMeasure} format={measureLabel} />
        </>
      }
    >
      {picks.length ? (
        <SimpleTable
          head={["Pick", "Manager", "Player", "Drafted", "Finished", measure === "season" ? "Pts" : "Lineup pts"]}
          align={["left", "left", "left", "right", "right", "right"]}
          highlight={(i) => picks[i].manager === highlighted}
          rows={picks.map((p) => [
            `${pickYear(p)}${slot(p)}`,
            p.manager,
            p.name,
            `${p.position}${p.drafted}`,
            `${p.position}${measure === "season" ? p.finished : p.lineupFinish}`,
            fmt(measure === "season" ? p.points : p.forTeam, 1),
          ])}
        />
      ) : (
        none
      )}
    </Panel>
  )
}

const gradeHelper = createColumnHelper<DataTableFeatures, DraftGradeRow>()
const gradeKeys = ["Picks", "Avg value", "Avg lineup value", "Hit %"] as const
const gradeColumns = gradeHelper.columns([
  gradeHelper.accessor("player", {
    header: ({ column }) => <SortableHeader column={column} title="Manager" />,
    enableHiding: false,
    filterFn: "excludes",
    cell: ({ getValue }) => <ManagerLink manager={String(getValue())} />,
  }),
  ...gradeKeys.map((key) =>
    gradeHelper.accessor(key, {
      header: ({ column }) => <SortableHeader column={column} title={key} />,
      ...numeric,
      ...((key === "Avg value" || key === "Avg lineup value") && { cell: ({ getValue }) => signed(Number(getValue())) }),
      ...(key === "Hit %" && { cell: ({ getValue }) => `${fmt(Number(getValue()), 0)}%` }),
    })
  ),
  ...(["Best", "Worst"] as const).map((key) => gradeHelper.accessor(key, { header: ({ column }) => <SortableHeader column={column} title={key} /> })),
])

export function DraftGrades({ grades, highlighted }: { grades: DraftGradeRow[]; highlighted: string | null }) {
  return (
    <Panel
      title="Draft grades"
      description="How each manager's first-half picks turned out, by the same values. Best drafter first."
      method="Averages over first-half picks, kickers and defenses aside. Hit %: picks that finished at or above where they were taken (full season). Best and Worst are by full-season value. Full-season values run below zero on average, because breakout pickups and late picks push early picks down the finishing order; compare managers with each other rather than with zero."
    >
      <DataTable columns={gradeColumns} data={grades} initialSorting={[{ id: "Avg value", desc: true }]} highlight={(r) => r.player === highlighted} phoneHidden={["Picks", "Hit %"]} />
    </Panel>
  )
}

export function DraftHabits({ habits, highlighted }: { habits: ReturnType<typeof draftHabits>; highlighted: string | null }) {
  // Each column's full colour is its biggest gap from the league average
  const limits = habits.columns.map((_, i) => Math.max(...habits.rows.map((r) => (r.values[i] == null ? 0 : Math.abs(r.values[i]! - habits.average[i])))))

  return (
    <Panel
      title="Draft habits"
      description="The round each position first goes, how many RBs and WRs go in the first five rounds, and picks ESPN marks as auto-drafted. Blue is above the league average, red below."
      method="Rounds and counts are averaged over each manager's drafts in the span; Auto picks is a total. ESPN doesn't document its auto-draft marker, so read Auto picks as ESPN's flag rather than a certain count of missed picks."
    >
      <HeatTable
        corner="Manager"
        columns={habits.columns}
        highlight={(m) => m === highlighted}
        rows={habits.rows.map((r) => ({
          key: r.manager,
          label: r.manager,
          cells: r.values.map((v, i) =>
            v == null
              ? { text: "", t: null }
              : {
                  text: Number.isInteger(v) ? String(v) : fmt(v, 1),
                  ...diverging(v - habits.average[i], limits[i]),
                  title: `${r.manager}, ${habits.columns[i]}: ${fmt(v, 1)} (league average ${fmt(habits.average[i], 1)})`,
                }
          ),
        }))}
      />
    </Panel>
  )
}
