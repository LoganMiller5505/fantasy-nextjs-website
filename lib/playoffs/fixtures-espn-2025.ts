// Generated from the ESPN feed (espn.matchup for 2025 weeks 15-17, with managers joined in the same way as
// getEspnMatchups in lib/playoffs/espn.ts), so filling the bracket from ESPN can be checked against the Sheet's
// rows for a finished season. Rows are [year, week, home, away, homePoints, awayPoints, final] tuples. Do not edit by hand.

import type { EspnMatchup } from "./espn-finals"

const ROWS: [number, number, string | null, string | null, number | null, number | null, boolean][] = [[2025,15,"Whieldon",null,148.3,null,true],[2025,15,"Dillon","Robert",127.12,146.8,true],[2025,15,"Max","Logan",147.4,136.54,true],[2025,15,"James",null,117.62,null,true],[2025,15,"Ethan","Andy",129.5,161.9,true],[2025,15,"Cali","Nick",97.88,101.16,true],[2025,15,"Matt","Landon",100.1,85.94,true],[2025,16,"Whieldon","Robert",186.8,105.8,true],[2025,16,"James","Max",142.76,75.1,true],[2025,16,"Dillon","Logan",127.9,109.22,true],[2025,16,"Andy","Nick",155.56,102.2,true],[2025,16,"Ethan","Matt",142.06,73.54,true],[2025,16,"Cali","Landon",90.88,99.3,true],[2025,17,"Whieldon","James",207.8,223.02,true],[2025,17,"Max","Robert",210.54,232.38,true],[2025,17,"Dillon","Logan",163.88,202.2,true],[2025,17,"Ethan","Andy",183.94,246.42,true],[2025,17,"Nick","Landon",185.78,191,true],[2025,17,"Cali","Matt",225.42,180.92,true]]

export const ESPN_MATCHUPS_2025: EspnMatchup[] = ROWS.map(([year, week_no, home, away, homePoints, awayPoints, final]) => ({
  year,
  week_no,
  home,
  away,
  homePoints,
  awayPoints,
  final,
}))
