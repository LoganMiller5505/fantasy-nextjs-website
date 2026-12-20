import "server-only"
import { sql } from "@/lib/db"
import type { EspnMatchup } from "./espn-finals"

// The ESPN reads behind the playoff home page: the season's playoff games (to fill weeks the Sheet
// hasn't uploaded yet), the round being played, and the finished season's story.

// `year`'s playoff games on ESPN, byes included. A game with a team that doesn't map to a manager
// comes back with both sides null, so it can't pass for a bye and holds its week back.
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
