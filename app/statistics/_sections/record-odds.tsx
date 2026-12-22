"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts"
import { ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import type { OddsGame, RecordOddsRow, Streak, StreakRun } from "../_lib/record-odds"
import { PRIOR_WEEKS } from "../_lib/score-model"
import { record, type Scope } from "../_lib/stats"
import { scopeLabel } from "../_components/scope"
import { Chart, Legend, ManagerLink, Panel, Picker, SERIES, SimpleTable, fmt } from "../_components/ui"

// Below this (in percent) a record is left off the chart's ends, so a career's long tails don't
// squeeze the bars that matter
const VISIBLE = 0.05

const METHOD = `Each game is decided by the manager's actual score that week against their opponent's form over the rest of the season (every week but that one), so the only luck left is who they happened to play and how that opponent showed up. The opponent's score is modelled as in the playoff odds: normal around their average, leaning on the league average the fewer weeks are in (their own weeks count for n/(n + ${PRIOR_WEEKS}) of it), with extra doubt about how good they really are. Those chances add up to the odds of every record (a Poisson binomial), with an opponent faced twice counted as the same team both times: however good they really were, it was the same in both games. Each season is judged by its own scores only. Worse record, Same record and Better record split those odds three ways (they add up to 100%): fewer wins than they got, exactly as many, or more. In the game log, Chance of losing is how often the opponent, drawn from their form over the rest of the season, beats the manager's actual score that week. Streak is the win or loss streak after each game (starting over each season), with the odds of every game in it going that way given the scores put up.`

const config = {
  odds: { label: "Odds" },
  lucky: { label: "Luckier than expected", theme: SERIES.blue },
  unlucky: { label: "Unluckier than expected", theme: SERIES.red },
} satisfies ChartConfig

// A chance in percent: whole percents in between, and the actual figure at the ends (0.18%,
// 0.0032%, 99.82%) rather than "<1%" or ">99%". Two significant figures of the chance itself, or
// of its gap to 100%.
function chanceFmt(x: number) {
  if (x <= 0 || x >= 100) return `${Math.min(100, Math.max(0, x))}%`
  if (x >= 1 && x <= 99) return `${Math.round(x)}%`
  const gap = x < 1 ? x : 100 - x
  const places = Math.ceil(-Math.log10(gap)) + 1
  return `${x.toFixed(places).replace(/\.?0+$/, "")}%`
}

// "lost 4 straight, a 3% chance with those scores"
const streakText = ({ label, odds }: Streak) => {
  const games = Number(label.slice(1))
  const what = label[0] === "W" ? (games === 1 ? "won 1" : `won ${games} straight`) : games === 1 ? "lost 1" : `lost ${games} straight`
  return `${what}, ${games === 1 ? "a game" : "a run"} with a ${chanceFmt(odds)} chance given those scores`
}

const STREAK_METHOD = `Every win or losing streak of two or more games, at its full length, ranked by how unlikely it was: the chance of every game in it going that way, given the scores the manager put up and how good each opponent was over the rest of the season (as in Chance of losing). An opponent met twice in a streak counts as the same team both times. Streaks start over each season.`

const TOP = 5

// The `TOP` least likely win (or losing) streaks across every manager
function longShots(rows: RecordOddsRow[], win: boolean) {
  return rows
    .flatMap((r) => r.streaks.filter((s) => s.win === win).map((s) => ({ player: r.player, ...s })))
    .sort((a, b) => a.odds - b.odds || Number(b.label.slice(1)) - Number(a.label.slice(1)))
    .slice(0, TOP)
}

function StreakTable({ title, description, runs, scope, highlighted }: {
  title: string
  description: string
  runs: (StreakRun & { player: string })[]
  scope: Scope
  highlighted: string | null
}) {
  return (
    <Panel title={title} description={description} method={STREAK_METHOD}>
      {runs.length ? (
        <SimpleTable
          head={["", "Manager", "Streak", "Weeks", "Odds"]}
          align={["left", "left", "right", "right", "right"]}
          highlight={(i) => runs[i].player === highlighted}
          rows={runs.map((s, i) => [
            i + 1,
            <ManagerLink key={`${s.player}${s.year}${s.from}`} manager={s.player} />,
            s.label,
            `${scope === "all" ? `${s.year} ` : ""}${s.from}–${s.to}${s.current ? " (current)" : ""}`,
            chanceFmt(s.odds),
          ])}
        />
      ) : (
        <p className="text-muted-foreground text-sm">No streaks of two or more games yet.</p>
      )}
    </Panel>
  )
}

const UPSET_METHOD = `Every regular-season game, ranked by how unlikely its result was: the chance the manager's actual score that week beats (or loses to) their opponent, with the opponent's score drawn from their form over the rest of the season, as in Chance of losing. A lucky win came on a score their opponent usually beats; an unlucky loss on one they usually don't.`

// The `TOP` least likely wins (or losses) across every manager, with the odds of that result
function upsets(rows: RecordOddsRow[], win: boolean) {
  return rows
    .flatMap((r) => r.upsets.filter((g) => g.win === win).map((g) => ({ player: r.player, ...g, odds: win ? 100 - g.lose : g.lose })))
    .sort((a, b) => a.odds - b.odds)
    .slice(0, TOP)
}

function UpsetTable({ title, description, games, scope, highlighted }: {
  title: string
  description: string
  games: (OddsGame & { player: string; odds: number })[]
  scope: Scope
  highlighted: string | null
}) {
  return (
    <Panel title={title} description={description} method={UPSET_METHOD}>
      {games.length ? (
        <SimpleTable
          head={["", "Manager", "Week", "Opponent", "Score", "Odds"]}
          align={["left", "left", "left", "left", "right", "right"]}
          highlight={(i) => games[i].player === highlighted}
          rows={games.map((g, i) => [
            i + 1,
            <ManagerLink key={`${g.player}${g.year}${g.short}`} manager={g.player} />,
            `${scope === "all" ? `${g.year} ` : ""}${g.short}`,
            <ManagerLink key={`${g.opponent}${g.year}${g.short}`} manager={g.opponent} />,
            `${fmt(g.pf, 1)}–${fmt(g.pa, 1)}`,
            chanceFmt(g.odds),
          ])}
        />
      ) : (
        <p className="text-muted-foreground text-sm">No games yet.</p>
      )}
    </Panel>
  )
}

// Unlucky: a better record was likelier than a worse one
const unlucky = (r: RecordOddsRow) => r.better >= r.worse

// How likely each record was, given the scores each manager put up and who they happened to play
export function RecordOdds({ rows, scope, highlighted }: { rows: RecordOddsRow[]; scope: Scope; highlighted: string | null }) {
  // The highlighted manager by default, else the unluckiest; a pick here overrides both
  const [picked, setPicked] = React.useState<string | null>(null)
  const managers = rows.map((r) => r.player).sort()
  const manager = [picked, highlighted, rows[0]?.player].find((m) => m != null && managers.includes(m))
  const row = rows.find((r) => r.player === manager)
  if (!row) return null

  const visible = row.dist.flatMap((p, wins) => (p >= VISIBLE || wins === row.wins ? [wins] : []))
  const chart = row.dist
    .map((p, wins) => ({ wins, record: record(wins, row.games - wins), odds: p }))
    .slice(Math.min(...visible), Math.max(...visible) + 1)

  return (
    <>
      <Panel
        title={`Record odds · ${scopeLabel(scope)}`}
        description="How likely each record was, given the scores each manager actually put up and how good their opponents were. Unluckiest first."
        method={METHOD}
      >
        <SimpleTable
          head={["Manager", "Record", "Expected W", "Worse record", "Same record", "Better record"]}
          align={["left", "right", "right", "right", "right", "right"]}
          highlight={(i) => rows[i].player === highlighted}
          rows={rows.map((r) => [
            <ManagerLink key={r.player} manager={r.player} />,
            r.record,
            fmt(r.forecastW, 1),
            chanceFmt(r.worse),
            chanceFmt(r.same),
            chanceFmt(r.better),
          ])}
        />
      </Panel>
      <Panel
        title={`${row.player}: every record they could have had`}
        description={`With the scores they put up, ${row.player}'s games were worth ${fmt(row.forecastW, 1)} wins. The odds of a worse record than ${row.record}: ${chanceFmt(row.worse)}. The same record: ${chanceFmt(row.same)}. A better one: ${chanceFmt(row.better)}. Current streak: ${streakText(row.streak)}.`}
        method={METHOD}
        controls={<Picker label="Manager" value={row.player} options={managers} onChange={setPicked} />}
      >
        <Chart config={config} className="aspect-auto h-64 w-full">
          <BarChart data={chart} margin={{ left: 0, right: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="record" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} />
            <YAxis tickLine={false} axisLine={false} width={40} tickFormatter={(v) => `${v}%`} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator formatter={(v) => `${fmt(Number(v), 1)}% chance`} />} />
            <Bar dataKey="odds" radius={3}>
              {chart.map((d) => (
                <Cell
                  key={d.wins}
                  fill={d.wins !== row.wins ? "var(--muted-foreground)" : unlucky(row) ? "var(--color-unlucky)" : "var(--color-lucky)"}
                  fillOpacity={d.wins === row.wins ? 1 : 0.35}
                />
              ))}
            </Bar>
          </BarChart>
        </Chart>
        <Legend
          items={[
            { label: `Actual record (${unlucky(row) ? "unluckier" : "luckier"} than expected)`, color: unlucky(row) ? SERIES.red : SERIES.blue },
            { label: "Other records", color: "muted" },
          ]}
        />
        {row.log.length ? (
          <SimpleTable
            head={["Week", "Opponent", "Result", "Chance of losing", "Record", "Streak"]}
            align={["left", "left", "right", "right", "right", "right"]}
            rows={row.log.map((g) => [
              g.short,
              <ManagerLink key={g.short} manager={g.opponent} />,
              `${g.win ? "W" : "L"} ${fmt(g.pf, 1)}–${fmt(g.pa, 1)}`,
              chanceFmt(g.lose),
              g.record,
              `${g.streak.label} · ${chanceFmt(g.streak.odds)}`,
            ])}
          />
        ) : (
          <p className="text-muted-foreground text-sm">Pick a season to see the game-by-game odds.</p>
        )}
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <StreakTable
          title="Luckiest win streaks"
          description={`The ${TOP} win streaks least likely to happen with the scores put up.`}
          runs={longShots(rows, true)}
          scope={scope}
          highlighted={highlighted}
        />
        <StreakTable
          title="Unluckiest losing streaks"
          description={`The ${TOP} losing streaks least likely to happen with the scores put up.`}
          runs={longShots(rows, false)}
          scope={scope}
          highlighted={highlighted}
        />
        <UpsetTable
          title="Luckiest wins"
          description={`The ${TOP} wins least likely to happen with the score put up.`}
          games={upsets(rows, true)}
          scope={scope}
          highlighted={highlighted}
        />
        <UpsetTable
          title="Unluckiest losses"
          description={`The ${TOP} losses least likely to happen with the score put up.`}
          games={upsets(rows, false)}
          scope={scope}
          highlighted={highlighted}
        />
      </div>
    </>
  )
}
