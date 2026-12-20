"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts"
import { Badge } from "@/components/ui/badge"
import { ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { emphasis } from "../_components/highlight"
import { Segmented, scopeLabel, when } from "../_components/scope"
import { Chart, Legend, Panel, SERIES, SimpleTable, fmt } from "../_components/ui"
import type { Origin } from "../_lib/espn/base"
import type { TradeRow, pointSources, tradeExtremes, tradeRecords } from "../_lib/espn/moves"
import type { Scope } from "../_lib/stats"

const ORIGINS: Origin[] = ["Draft", "Trade", "Pickup"]

const config = {
  Draft: { label: "Drafted", theme: SERIES.blue },
  Trade: { label: "Traded for", theme: SERIES.aqua },
  Pickup: { label: "Picked up", theme: SERIES.orange },
} satisfies ChartConfig

const signed = (x: number) => (x > 0 ? `+${x.toFixed(1)}` : x.toFixed(1))
const none = <p className="text-muted-foreground text-sm">Nothing in this span.</p>

// When a trade happened, tagged if it's still waiting out the league's review period
function TradeWhen({ when, pending }: { when: string; pending: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      {when}
      {pending && <Badge variant="outline">In review</Badge>}
    </span>
  )
}

export function PointSources({ sources, scope, highlighted }: { sources: ReturnType<typeof pointSources>; scope: Scope; highlighted: string | null }) {
  return (
    <Panel
      title={`Where the points came from · ${scopeLabel(scope)}`}
      description="The share of each manager's starter points scored by players they drafted, traded for, and picked up. Most drafted first."
      method="Drafted: taken by that manager in that season's draft, even if dropped and picked up again later. Traded for: received in a trade. Picked up: everyone else, from waivers or free agency. Regular season only."
    >
      <Chart config={config} className="aspect-auto w-full" style={{ height: sources.length * 30 + 40 }}>
        <BarChart data={sources} layout="vertical" barCategoryGap={4} margin={{ left: 8, right: 16 }}>
          <CartesianGrid horizontal={false} />
          <XAxis type="number" domain={[0, 100]} unit="%" tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="manager" tickLine={false} axisLine={false} width={72} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v, name) => `${config[name as Origin].label}: ${fmt(Number(v), 1)}%`} />} />
          {ORIGINS.map((o, i) => (
            <Bar key={o} dataKey={o} stackId="share" radius={i === ORIGINS.length - 1 ? [0, 4, 4, 0] : 0}>
              {sources.map((r) => (
                <Cell key={r.manager} fill={`var(--color-${o})`} fillOpacity={emphasis(r.manager, highlighted)} />
              ))}
            </Bar>
          ))}
        </BarChart>
      </Chart>
      <Legend items={ORIGINS.map((o) => ({ label: config[o].label, color: config[o].theme }))} />
    </Panel>
  )
}

export function TradeLedger({ trades, scope, highlighted }: { trades: TradeRow[]; scope: Scope; highlighted: string | null }) {
  const season = (year: number) => (scope === "all" ? `${year} ` : "")
  // One row per side of each trade, with the date on its first
  const ledger = trades.flatMap((trade) => trade.sides.map((side, i) => ({ trade, side, first: i === 0 })))

  return (
    <Panel
      title="Trade ledger"
      description="What each side got, and what it scored for them for the rest of the season."
      method="Used counts weeks after the trade in which the player started for the manager who received him; Got counts every week he was on that roster, started or not. Playoffs included. The side whose new players scored more in its lineup is marked ✓. A trade tagged In review was accepted but is still in the league's review period; it scores from the week it goes through."
    >
      {trades.length ? (
        <SimpleTable
          head={["When", "Manager", "Received", "Used", "Got"]}
          align={["left", "left", "left", "right", "right"]}
          highlight={(i) => ledger[i].side.manager === highlighted}
          rows={ledger.map(({ trade, side, first }) => [
            first ? <TradeWhen key="when" when={`${season(trade.year)}${trade.week}`} pending={trade.pending} /> : "",
            `${side.manager}${trade.winner === side.manager ? " ✓" : ""}`,
            side.received.map((r) => (trade.pending ? r.name : `${r.name} (${fmt(r.points, 1)})`)).join(", "),
            trade.pending ? "—" : fmt(side.points, 1),
            trade.pending ? "—" : fmt(side.got, 1),
          ])}
        />
      ) : (
        <p className="text-muted-foreground text-sm">No trades in this span.</p>
      )}
    </Panel>
  )
}

type End = "Wins" | "Losses"
const ENDS: End[] = ["Wins", "Losses"]

// The trades that did the most for a roster and the most damage, and each manager's record
export function TradeResults({
  extremes,
  records,
  scope,
  highlighted,
}: {
  extremes: ReturnType<typeof tradeExtremes>
  records: ReturnType<typeof tradeRecords>
  scope: Scope
  highlighted: string | null
}) {
  const [end, setEnd] = React.useState<End>("Wins")
  const trades = end === "Wins" ? extremes.best : extremes.worst

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel
        title={end === "Wins" ? "Trade wins" : "Trade losses"}
        description="Each side of a trade by its margin: what its new players scored in its lineup, less what the other side's did."
        method="Points count weeks after the trade in which a player started for the manager who received him, playoffs included. In a three-way deal the margin is against the average of the other sides."
        controls={<Segmented label="Wins or losses" size="sm" options={ENDS} value={end} onChange={setEnd} />}
      >
        {trades.length ? (
          <SimpleTable
            head={["When", "Manager", "Got", "Gave", "Margin"]}
            align={["left", "left", "left", "left", "right"]}
            highlight={(i) => trades[i].manager === highlighted}
            rows={trades.map((t) => [when(scope, t.year, t.week), `${t.manager} with ${t.partners.join(", ")}`, t.received.join(", "), t.gave.join(", "), signed(t.margin)])}
          />
        ) : (
          none
        )}
      </Panel>
      <Panel title="Trade records" description="Trades won and lost by margin, and the net. Best trader first.">
        {records.length ? (
          <SimpleTable
            head={["Manager", "Trades", "W-L", "Net"]}
            align={["left", "right", "right", "right"]}
            highlight={(i) => records[i].manager === highlighted}
            rows={records.map((r) => [r.manager, r.trades, `${r.won}-${r.lost}`, signed(r.net)])}
          />
        ) : (
          none
        )}
      </Panel>
    </div>
  )
}
