import "server-only"
import { getRosters } from "@/app/statistics/_lib/data"
import { sql } from "@/lib/db"
import type { EspnMatchup } from "./espn-finals"
import { dropStale, liveRound, withLiveOdds, type LiveOdds, type LiveRound, type LiveSpot } from "./live"
import { atMoment, replayMoment, withEstimates } from "./replay"
import { seasonStory, type SeasonStory } from "./story"

// The ESPN reads behind the playoff home page: the season's playoff games (to fill weeks the Sheet
// hasn't uploaded yet), the round being played, and the finished season's story.

// `year`'s playoff games on ESPN, byes included. A game with a team that doesn't map to a manager
// comes back with both sides null, so it can't pass for a bye and holds its week back. ESPN's live
// odds are read separately (getLiveOdds), so this read never depends on them.
export async function getEspnMatchups(year: number): Promise<EspnMatchup[]> {
  const rows = (await sql`
    select m.season::int as year, m.matchup_period_id::int as week_no,
           m.home_team_id is not null as has_home, m.away_team_id is not null as has_away,
           hm.name as home, am.name as away,
           m.home_points::float8 as "homePoints", m.away_points::float8 as "awayPoints", m.is_final as final
    from espn.matchup m
    join espn.matchup_period mp on mp.season = m.season and mp.matchup_period_id = m.matchup_period_id and mp.is_playoff
    left join espn.team ht on ht.season = m.season and ht.team_id = m.home_team_id
    left join espn.member_manager_map hmm on hmm.member_id = ht.primary_owner
    left join league.manager hm on hm.manager_id = hmm.manager_id
    left join espn.team at on at.season = m.season and at.team_id = m.away_team_id
    left join espn.member_manager_map amm on amm.member_id = at.primary_owner
    left join league.manager am on am.manager_id = amm.manager_id
    where m.season = ${year}
    order by m.matchup_period_id, m.matchup_id`) as (EspnMatchup & { has_home: boolean; has_away: boolean })[]
  return rows.map(({ has_home, has_away, ...m }) =>
    (has_home && !m.home) || (has_away && !m.away) ? { ...m, home: null, away: null } : m
  )
}

// ESPN's win probability and live projected total for each side of `year`'s playoff games in `week`.
// They aren't in espn.matchup: they come from the sync's newest stored copy of ESPN's matchup feed
// (mMatchupScore).
async function getLiveOdds(year: number, week: number): Promise<LiveOdds[]> {
  return (await sql`
    with feed as (
      select payload from espn.raw_response
      where season = ${year} and scoring_period is null and 'mMatchupScore' = any(views)
      order by fetched_at desc limit 1
    )
    select m.matchup_period_id::int as week_no, hm.name as home, am.name as away,
           (g->'home'->>'winProbability')::float8 as "homeWin", (g->'away'->>'winProbability')::float8 as "awayWin",
           (g->'home'->>'totalProjectedPointsLive')::float8 as "homeProjected",
           (g->'away'->>'totalProjectedPointsLive')::float8 as "awayProjected"
    from feed, jsonb_array_elements(feed.payload->'schedule') g
    join espn.matchup m on m.season = ${year} and m.matchup_id = (g->>'id')::int and m.matchup_period_id = ${week}
    join espn.team ht on ht.season = m.season and ht.team_id = m.home_team_id
    join espn.member_manager_map hmm on hmm.member_id = ht.primary_owner
    join league.manager hm on hm.manager_id = hmm.manager_id
    join espn.team at on at.season = m.season and at.team_id = m.away_team_id
    join espn.member_manager_map amm on amm.member_id = at.primary_owner
    join league.manager am on am.manager_id = amm.manager_id`) as LiveOdds[]
}

// ESPN's live odds, or none if they can't be read: a live card then shows no chance, and our own
// rougher projection
async function liveOdds(year: number, week: number): Promise<LiveOdds[]> {
  try {
    return await getLiveOdds(year, week)
  } catch (e) {
    console.error("ESPN live odds failed:", e instanceof Error ? e.name : "unknown")
    return []
  }
}

// Every team's starters in `year`'s league week `week`, with their NFL game's kickoff, left-over rows
// from dropped players taken out (dropStale)
async function weekStarters(year: number, week: number): Promise<LiveSpot[]> {
  const [spots, slots] = await Promise.all([
    sql`
    select m.name as manager, p.full_name as name, l.abbrev as slot, r.points::float8 as points,
           r.projected_points::float8 as projected, pg.starts_at as kickoff, coalesce(pg.stats_official, false) as official,
           r.pro_team_id is not null as "hasTeam", r.acquired_at as acquired
    from espn.roster_entry r
    join espn.matchup_period mp on mp.season = r.season and r.scoring_period = any(mp.scoring_periods)
    join espn.lineup_slot l on l.slot_id = r.lineup_slot_id and l.is_starter
    join espn.team t on t.season = r.season and t.team_id = r.team_id
    join espn.member_manager_map mm on mm.member_id = t.primary_owner
    join league.manager m using (manager_id)
    join espn.player p on p.player_id = r.player_id
    left join espn.pro_game pg on pg.season = r.season and pg.scoring_period = r.scoring_period
      and r.pro_team_id in (pg.home_pro_team_id, pg.away_pro_team_id)
    where r.season = ${year} and mp.matchup_period_id = ${week}`,
    sql`
    select l.abbrev as slot, r.count::int as count
    from espn.roster_slot_rule r
    join espn.lineup_slot l using (slot_id)
    where r.season = ${year} and l.is_starter`,
  ])
  const counts = Object.fromEntries((slots as { slot: string; count: number }[]).map((r) => [r.slot, r.count]))
  return dropStale(spots as LiveSpot[], counts)
}

// The playoff week being played on ESPN, if one is: its games, each team's starters with their NFL
// game's kickoff, and each game's winner once it's decided (live.ts). Null once every playoff game of
// `year` is final (or none has started).
export async function getLiveRound(year: number): Promise<LiveRound | null> {
  const matchups = await getEspnMatchups(year)
  const open = matchups.filter((m) => !m.final && m.away !== null)
  if (!open.length) return null
  const week = Math.min(...open.map((m) => m.week_no))
  const [spots, odds] = await Promise.all([weekStarters(year, week), liveOdds(year, week)])
  return liveRound(withLiveOdds(matchups.filter((m) => m.week_no === week), odds), spots, new Date())
}

// A finished season's playoff week replayed as if it were being played (the preview pages): the week
// after `asOf`, stopped at 4:30pm ET on its Sunday, with each side's chance estimated (replay.ts).
// Null when that week isn't a playoff week ESPN has.
export async function getReplayRound(year: number, asOf: number): Promise<{ round: LiveRound; moment: Date; week: number } | null> {
  const week = asOf + 1
  const matchups = (await getEspnMatchups(year)).filter((m) => m.week_no === week)
  if (!matchups.length) return null
  const spots = await weekStarters(year, week)
  const kickoffs = spots.map((s) => s.kickoff).filter((k): k is Date => k != null)
  if (!kickoffs.length) return null
  const moment = replayMoment(kickoffs)
  const unplayed = matchups.map((m) => ({ ...m, final: false }))
  // A replay never decides a game early: its bracket only moves on whole uploaded weeks
  const round = Object.fromEntries(
    Object.entries(liveRound(unplayed, atMoment(spots, moment), moment)).map(([k, g]) => [k, { ...g, winner: null }])
  )
  return { round: withEstimates(round), moment, week }
}

// A finished season's story: awards and each team's season, from the same ESPN data as the stats tabs
export async function getSeasonStory(year: number): Promise<SeasonStory> {
  const { espn, base } = await getRosters()
  return seasonStory(espn, base, year)
}
