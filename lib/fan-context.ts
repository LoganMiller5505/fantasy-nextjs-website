import "server-only"
import { tool } from "ai"
import { z } from "zod"
import { getRaceAsOf } from "@/app/statistics/_lib/data"
import { playoffHistory } from "@/app/statistics/_lib/playoffs"
import {
  careers,
  latestYear,
  lookingAhead,
  luckRows,
  managersIn,
  playedSides,
  playoffSeeds,
  record,
  recordBook,
  rivalry,
  scoringRanks,
  seasonRecords,
  seasonResults,
  standings,
  streaks,
  type Side,
} from "@/app/statistics/_lib/stats"
import { getLeague, type League } from "@/lib/league"
import { POWER_RANKINGS, TEAMS, getRankings, type TeamKey } from "@/lib/power-rankings"

// What the fans replying to a tweet can know: the league as it stood on the tweet's date, and
// nothing after. Every reply, whenever it's written (a rewrite weeks later included), sees the
// league through leagueAsOf(the tweet's posted_on). The brief and the tools below read only from
// that, never from the live league, so a reply can't know a result that came after the tweet.
//
// When results count as known: a fantasy week's games end with Monday Night Football, and its
// scores (and Andy's power rankings for it) are out the next day. So a week counts from the
// Tuesday after its Monday night game. The weeks have no dates in the database; they come from the
// NFL calendar: week 1 kicks off the Thursday after Labor Day (the first Monday of September), so
// NFL week k's Monday night is Labor Day + 7k days. A double week covers two NFL weeks.

const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

function laborDay(year: number) {
  const sept1 = Date.UTC(year, 8, 1)
  return sept1 + ((8 - new Date(sept1).getUTCDay()) % 7) * DAY
}

// "YYYY|week" → the date (YYYY-MM-DD) of the Monday night that ends that fantasy week
function weekEnds(league: League) {
  const ends = new Map<string, string>()
  for (const year of new Set(league.weeks.map((w) => w.year))) {
    let nflWeek = 0
    for (const w of league.weeks.filter((w) => w.year === year).sort((a, b) => a.week_no - b.week_no)) {
      nflWeek += w.is_double_week ? 2 : 1
      ends.set(`${year}|${w.week_no}`, iso(laborDay(year) + 7 * nflWeek * DAY))
    }
  }
  return ends
}

export type AsOf = Awaited<ReturnType<typeof leagueAsOf>>

// The league as it stood on `date` (YYYY-MM-DD). Games not played by then keep their place in the
// schedule (the schedule is known in advance) but lose their points, so every statistics function
// treats them as still to come. A season with nothing played yet is left out entirely.
export async function leagueAsOf(date: string) {
  const full = await getLeague()
  const ends = weekEnds(full)
  const known = (year: number, week: number) => {
    const end = ends.get(`${year}|${week}`)
    return end != null && end < date
  }
  const years = new Set(full.weeks.filter((w) => known(w.year, w.week_no)).map((w) => w.year))

  const league: League = {
    teams: full.teams.filter((t) => years.has(t.year)),
    weeks: full.weeks.filter((w) => years.has(w.year)),
    games: full.games
      .filter((g) => years.has(g.year))
      .map((g) => (known(g.year, g.week_no) ? g : { ...g, points: null })),
    powerRankings: full.powerRankings.filter((p) => known(p.year, p.week_no)),
  }
  const sides = playedSides(league)
  const results = years.size ? seasonResults(league, sides) : []
  const year = years.size ? latestYear(league) : null
  const week = year ? Math.max(...sides.filter((s) => s.year === year).map((s) => s.week_no)) : null
  const label = (w: number | null) => full.weeks.find((x) => x.year === year && x.week_no === w)?.label ?? null
  const nextWeek = year ? league.games.filter((g) => g.year === year && g.points == null).map((g) => g.week_no).sort((a, b) => a - b)[0] ?? null : null

  // Andy's write-ups (lib/power-rankings.ts) are this season's: the live league's latest
  const rankWeeks = year === latestYear(full) && week ? POWER_RANKINGS.filter((w) => w.week <= week) : []

  // The playoff race takes seconds to work out, so only when a tool asks for it
  let race: ReturnType<typeof getRaceAsOf> | undefined
  return {
    date,
    league,
    sides,
    results,
    year,
    week,
    weekLabel: label(week),
    nextLabel: label(nextWeek),
    rankWeeks,
    race: () => (race ??= year ? getRaceAsOf(league, sides, results) : Promise.resolve(null)),
  }
}

const alias = (manager: string) => TEAMS[manager as TeamKey]?.alias ?? manager
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)
const blurbOf = (r: { andyDescription?: string; description?: string }) => r.andyDescription ?? r.description ?? ""
const score = (s: Side) => `${s.manager} ${s.pf} - ${s.opponent} ${s.pa}`

// The short brief every call gets: the date, the standings, the last week's results and Andy's
// latest rankings, all as of the tweet
export function brief(asOf: AsOf) {
  const { year, week, league, sides } = asOf
  if (!year || !week) return `Today is ${asOf.date}. No league games have been played yet.`

  const season = sides.filter((s) => s.year === year)
  const division = new Map(league.teams.filter((t) => t.year === year).map((t) => [t.manager, t.division]))
  const table = standings(season).map((r, i) =>
    `${i + 1}. ${r.manager}'s team "${alias(r.manager)}"${division.get(r.manager) ? ` (${division.get(r.manager)})` : ""}: ${r.wins}-${r.losses}`)
  const results = season.filter((s) => s.week_no === week && s.win).map(score)

  const rankWeek = asOf.rankWeeks.at(-1)?.week
  const ranks = rankWeek
    ? getRankings(asOf.rankWeeks, rankWeek).map((r) => `${r.newRank}. ${r.name} (${r.record})${blurbOf(r) ? `: ${clip(blurbOf(r), 240)}` : ""}`)
    : []

  return [
    `Today is ${asOf.date}, in the ${year} season, after ${asOf.weekLabel}.${asOf.nextLabel ? ` Next up: ${asOf.nextLabel}.` : ""}`,
    "",
    `${year} standings:`, ...table,
    "", `${asOf.weekLabel} results:`, ...results,
    ...(ranks.length ? ["", `Andy's week ${rankWeek} power rankings:`, ...ranks] : []),
  ].join("\n")
}

// Each team's situation as of the tweet, cheaply (no playoff odds): for the fans' moods, and for
// picking which teams' fans turn up
export type Situation = {
  manager: string
  place: number
  teams: number
  wins: number
  losses: number
  division: string | null
  // The current streak, as +n (won n straight) or -n (lost n straight)
  streak: number
  lastOpponent: string | null
  nextOpponent: string | null
}

export function situations(asOf: AsOf): Map<string, Situation> {
  const { year, league, sides } = asOf
  const out = new Map<string, Situation>()
  if (!year) return out
  const season = sides.filter((s) => s.year === year)
  const table = standings(season)
  const division = new Map(league.teams.filter((t) => t.year === year).map((t) => [t.manager, t.division]))
  const next = lookingAhead(league, sides)?.matchups ?? []
  for (const [i, row] of table.entries()) {
    const m = row.manager
    const mine = season.filter((s) => s.manager === m).sort((a, b) => a.week_no - b.week_no)
    const run = streaks(m, mine).at(-1)
    const game = next.find((g) => g.home.manager === m || g.away.manager === m)
    out.set(m, {
      manager: m,
      place: i + 1,
      teams: table.length,
      wins: row.wins,
      losses: row.losses,
      division: division.get(m) ?? null,
      streak: run ? (run.kind === "W" ? run.length : -run.length) : 0,
      lastOpponent: mine.at(-1)?.opponent ?? null,
      nextOpponent: game ? (game.home.manager === m ? game.away.manager : game.home.manager) : null,
    })
  }
  return out
}

// One team this season, as of the tweet: the teamReport tool, and the facts the prompt gives about
// the teams in the news
export async function teamReport(asOf: AsOf, m: string) {
  const { year, league, sides, results } = asOf
  const season = sides.filter((s) => s.year === year)
  const game = (s: Side) => `${s.short} ${s.year}: ${s.win ? "W" : "L"} ${s.pf}-${s.pa} vs ${s.opponent}`
  const table = standings(season)
  const place = table.findIndex((r) => r.manager === m)
  const row = table[place]
  const div = league.teams.find((t) => t.year === year && t.manager === m)?.division ?? null
  const divTable = table.filter((r) => league.teams.find((t) => t.year === year && t.manager === r.manager)?.division === div)
  const mine = season.filter((s) => s.manager === m)
  const ppg = year ? scoringRanks(league, sides).ranks[m]?.[year] : undefined
  const luck = year ? luckRows(sides, year).find((r) => r.player === m) : undefined
  const streak = streaks(m, sides.filter((s) => s.manager === m)).at(-1)
  const next = lookingAhead(league, sides)?.matchups.find((g) => g.home.manager === m || g.away.manager === m)
  const opponent = next ? (next.home.manager === m ? next.away.manager : next.home.manager) : null
  const odds = (await asOf.race())?.rows.find((r) => r.manager === m)
  const career = careers(league, sides, results).rows.find((r) => r.manager === m)
  const finishes = playoffHistory(league, sides, results).finishes.filter((f) => f.manager === m && f.place <= 4)
  const ranks = asOf.rankWeeks.map((w) => ({ week: w.week, rank: w.rankings.find((r) => r.team === m)?.rank }))
  const latest = asOf.rankWeeks.at(-1)?.rankings.find((r) => r.team === m)

  return {
    team: `${m}'s "${alias(m)}"`,
    place: row ? `${place + 1} of ${table.length}` : null,
    record: row ? record(row.wins, row.losses) : null,
    pointsFor: row?.pf, pointsAgainst: row?.pa,
    division: div ? `${div}, ${divTable.findIndex((r) => r.manager === m) + 1} of ${divTable.length}` : null,
    pointsPerGame: ppg ? `${ppg.ppg}, ${ppg.rank} of ${ppg.of} in the league` : null,
    luck: luck ? `${luck.Luck > 0 ? "+" : ""}${luck.Luck} wins vs expected (all-play ${luck["All-play"]}, close games ${luck.Close})` : null,
    streak: streak ? `${streak.length}${streak.kind}` : null,
    recentGames: mine.slice(-3).map(game),
    nextGame: opponent ? `${asOf.nextLabel} vs ${opponent} ("${alias(opponent)}")` : null,
    playoffOdds: odds ? { playoffs: `${odds.playoffs}%`, divisionTitle: `${odds.divisionTitle}%`, projectedWins: odds.projectedWins, status: odds.status } : null,
    andyRankByWeek: ranks.filter((r) => r.rank).map((r) => `W${r.week}: ${r.rank}`).join(", ") || null,
    andyLatestTake: latest ? clip(blurbOf(latest), 300) : null,
    career: career ? { record: career.career, titles: career.titles, playoffAppearances: career.playoffs, seasons: career.seasons } : null,
    bestFinishes: finishes.map((f) => `${f.year}: ${f.label}`),
  }
}

// Two teams' all-time series, as of the tweet: the headToHead tool, and the series the prompt gives
// for the teams in the news
export function headToHeadFacts(asOf: AsOf, a: string, b: string) {
  const r = rivalry(asOf.sides, a, b)
  return {
    series: `${a} ${r.wins}-${r.losses} ${b}`,
    points: `${a} ${r.pf}, ${b} ${r.pa}`,
    streak: r.streak ? `${r.streak.holder} has won ${r.streak.length} straight` : null,
    games: r.games.map((g) => `${g.when}${g.playoff ? " (playoffs)" : ""}: ${a} ${g.pf} - ${b} ${g.pa}`),
  }
}

// All-time records, as of the tweet
export function recordBookFacts(asOf: AsOf) {
  const { year, league, sides } = asOf
  if (!year) return null
  const book = recordBook(sides, managersIn(league, year))
  const seasons = seasonRecords(league, sides)
  const g = (l: { manager: string; opponent: string; pf: number; pa: number; year: number; short: string }) =>
    `${l.manager} ${l.pf} vs ${l.opponent} ${l.pa} (${l.year} ${l.short})`
  return {
    highestScore: g(book.highest), lowestScore: g(book.lowest),
    biggestBlowout: g(book.blowout), closestGame: g(book.closest),
    highestScoreInALoss: g(book.highestLoss), lowestScoreInAWin: g(book.lowestWin),
    longestWinStreak: `${book.longestWin.manager}, ${book.longestWin.length} (${book.longestWin.from} to ${book.longestWin.to})`,
    longestLosingStreak: `${book.longestLoss.manager}, ${book.longestLoss.length} (${book.longestLoss.from} to ${book.longestLoss.to})`,
    currentStreaks: book.currentStreaks.map((s) => `${s.manager} ${s.length}${s.kind}`),
    seasons: seasons && {
      best: `${seasons.best.manager} ${seasons.best.year} (${seasons.best.record})`,
      worst: `${seasons.worst.manager} ${seasons.worst.year} (${seasons.worst.record})`,
      highestPointsPerGame: `${seasons.highestPpg.manager} ${seasons.highestPpg.year} (${seasons.highestPpg.ppg})`,
      lowestPointsPerGame: `${seasons.lowestPpg.manager} ${seasons.lowestPpg.year} (${seasons.lowestPpg.ppg})`,
      luckiest: `${seasons.luckiest.manager} ${seasons.luckiest.year} (${seasons.luckiest.luck})`,
      unluckiest: `${seasons.unluckiest.manager} ${seasons.unluckiest.year} (${seasons.unluckiest.luck})`,
    },
  }
}

// Every past season's finish, as of the tweet
export function leagueHistoryFacts(asOf: AsOf) {
  return {
    seasons: asOf.results.map((r) => ({
      season: r.year,
      ...(r.inProgress ? { inProgress: true } : { champion: r.champion, runnerUp: r.runnerUp, third: r.third }),
      regularSeasonBest: r.regularSeasonTop,
      pointsLeader: r.pointsLeader,
    })),
  }
}

// Tools the model can call for more than the brief, each reading only the league as of the tweet
export function fanTools(asOf: AsOf) {
  const { year, league, sides, results } = asOf
  if (!year) return undefined
  const managers = managersIn(league, year)
  const team = z.enum(managers as [string, ...string[]])
    .describe(`A team, by its manager's name: ${managers.map((m) => `${m} = "${alias(m)}"`).join(", ")}`)
  const season = sides.filter((s) => s.year === year)

  return {
    teamReport: tool({
      description: "One team this season: place, record, points, scoring rank, luck, streak, recent games, next opponent, playoff odds, Andy's ranking of them, and their history.",
      inputSchema: z.object({ team }),
      execute: async ({ team: m }) => teamReport(asOf, m),
    }),

    headToHead: tool({
      description: "Every game two teams have played each other, all-time, and who holds the series.",
      inputSchema: z.object({ a: team, b: team }),
      execute: async ({ a, b }) => headToHeadFacts(asOf, a, b),
    }),

    weekScores: tool({
      description: `Every score from one week. Defaults to the latest week played (${asOf.weekLabel}).`,
      inputSchema: z.object({
        week: z.number().int().optional().describe("The week number"),
        season: z.number().int().optional().describe(`The season; defaults to ${year}`),
      }),
      execute: async ({ week, season: y }) => {
        const yr = y ?? year
        const wk = week ?? (yr === year ? asOf.week : null)
        const games = sides.filter((s) => s.year === yr && s.week_no === wk && s.win)
        if (!games.length) return { error: `No scores for week ${wk ?? "?"} of ${yr}: it hasn't been played as of ${asOf.date}.` }
        return { week: `${games[0].label}, ${yr}`, games: games.map(score) }
      },
    }),

    playoffPicture: tool({
      description: "The playoff race: each team's playoff and division odds and who has clinched or been eliminated, or once the regular season is over, the seeds and playoff results so far.",
      inputSchema: z.object({}),
      execute: async () => {
        const race = await asOf.race()
        if (race) {
          return {
            teams: race.rows.map((r) => ({
              team: r.manager, record: r.record, playoffs: `${r.playoffs}%`, divisionTitle: `${r.divisionTitle}%`,
              projectedWins: r.projectedWins, status: r.status,
            })),
          }
        }
        const division = new Map(league.teams.filter((t) => t.year === year).map((t) => [t.manager, t.division]))
        const seeds = playoffSeeds(standings(season), (m) => division.get(m) ?? null)
        const result = results.find((r) => r.year === year)
        return {
          seeds: seeds.map((m, i) => `${i + 1}. ${m}`),
          playoffGames: season.filter((s) => s.playoff && s.win).map((s) => `${s.label}: ${score(s)}`),
          champion: result?.champion ?? null,
        }
      },
    }),

    recordBook: tool({
      description: "All-time league records: highest and lowest scores, biggest blowouts, closest games, longest streaks, best and worst seasons.",
      inputSchema: z.object({}),
      execute: async () => recordBookFacts(asOf),
    }),

    leagueHistory: tool({
      description: "Every past season: champion, runner-up, third place, best regular-season record and points leader.",
      inputSchema: z.object({}),
      execute: async () => leagueHistoryFacts(asOf),
    }),
  }
}
