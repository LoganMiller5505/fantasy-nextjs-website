# Playoff Home Page × ESPN Data — Design

## Context

The playoff home page on `main` reads only the `league` tables:
- the bracket, with a stats panel when you click a game
- the loser's-bracket ladder, knocked-out teams and past champions
- the champion and last-place cards, plus the final standings, once the season is over

Those tables change once a week, when the Google Sheet is uploaded. The `espn` schema is synced by a
homelab job every few hours and already holds in-progress playoff games, projections and player-level
data. Its calculations live on `more-stats`.

The user wants the home page to use ESPN for two jobs:
1. **Follow the playoffs as they happen**, without waiting for the Sheet.
2. **Tell the season's story once it's over.** This is what visitors see from Week 17 until next season.

**Timing:** today is Sun Dec 20, with Week 15 (Round 1) in progress. Week 16 is the semis and Week 17
the final. The live layer is worth most if it ships before Week 17 kicks off (about Dec 31).

## What was found

- **ESPN matches the Sheet.**
  - 2026 Week 14 scores are identical.
  - All 17 of 2025's week 15–17 playoff pairings match, with no point differences.
  - ESPN tiers its playoff games `WINNERS_BRACKET`, `WINNERS_CONSOLATION_LADDER` and
    `LOSERS_CONSOLATION_LADDER`.
- **What ESPN has for a game in progress:**
  - `espn.matchup`: points, with `is_final` false until the week ends.
  - `espn.roster_entry`: projections for every spot.
  - `espn.pro_game`: each NFL game's `starts_at` and `stats_official`.
  - A starter's own `game_id` is null until his game is played, so "players left" needs a join from his
    pro team and NFL week to `pro_game`.
- **Gaps in the existing ESPN code:**
  - `rosterBase` (`app/statistics/_lib/espn/base.ts`) only covers closed (`is_final`) weeks, so the live
    week needs its own read.
  - `getRosters()` (`app/statistics/_lib/data.ts`) is the cached loader already used by the stats pages.
- The old home design ruled out "live scores or an ESPN integration" as a non-goal. The user is
  reversing that here.

## Goals, non-goals, anti-goals

**Goals**
- The bracket, ladder and phase move as soon as ESPN calls a week final.
- Games in progress show the score, a projection, players left and both lineups.
- Once the season is over, the page shows a league-wide season story plus each team's own ESPN season.

**Non-goals**
- Real-time scores. Freshness is set by the sync schedule, which lives in fantasy-espn-api and
  isn't changed here.
- Changing the stats pages, or the Sheet upload.
- The regular-season home page (welcome, cards, rankings).

**Anti-goals**
- A bracket that's wrong or that flips back and forth.
- The home page breaking when ESPN data is missing or fails to load. It must fall back to today's
  Sheet-only page.
- Nothing usable on a phone.
- Made-up storylines. Every award is a computed fact.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **Picked** | **Fill gaps from ESPN:** before the bracket is built, add ESPN's finished playoff games the Sheet doesn't have yet as league rows. Live data rides alongside as a separate layer | Smallest change. The tested bracket, ladder, phase and standings rules run unchanged |
| Rejected | Read ESPN's own bracket tiers | Two sources decide the bracket, and they can disagree |
| Rejected | Have the sync write rows into `league.game` | Crosses into another repo and replaces part of the Sheet upload. The live layer would still need site work |

## Design

### 1. Filling from ESPN: `lib/playoffs/espn.ts` (server-only, new)

- `espnFinals(espn, league, year)` returns league `Game` rows for **playoff weeks of `year` that the
  Sheet hasn't uploaded and where every one of ESPN's matchups for that week is final.**
  - It fills whole weeks only, so the phase never sits half-advanced.
  - Managers are mapped through `espn.team` → `member_manager_map` → `league.manager`. The existing
    `getEspn()` team data already does this.
  - Byes (no away team) produce no row, matching the Sheet.
- `getPlayoffHome()` (`lib/playoffs/index.ts`), **live season only:** merge these rows into
  `stats.league.games` before anything else runs, then rebuild `sides` with `playedSides`.
  - If the Sheet already has a week, the Sheet wins.
  - Replays (`?year=…&asOf=…`) don't change. 2025 is fully uploaded.
- **Rule check (first task):** run `espnFinals` on 2025 against a league with weeks 15–17 removed.
  It must reproduce the Sheet's rows exactly. If it doesn't, stop and report.

### 2. Live layer: `getLiveRound()` in `lib/playoffs/espn.ts`

For the live season, when the current playoff week's ESPN matchups aren't all final, return one entry
per game, keyed by the two managers, holding for each team:
- the score so far
- a projected total: points of starters whose NFL game is final, plus projections for the rest
- players left, counting starters whose NFL game hasn't started or isn't `stats_official`
- the starters, each with name, slot, points, projection and status (done / playing / to play)

It reads the current week's `roster_entry`, `player` and `pro_game` directly, kept small. It doesn't use
`rosterBase`.

**Showing it:**
- `GameLine` (`app/_components/playoffs/game-line.tsx`) shows the live score with an "in progress" tag,
  `proj N` and "N left". This applies to bracket games and loser's-bracket games, since `LosersBracket`
  reuses the same line.
- `TaleOfTheTape` (`tale-of-the-tape.tsx`) keeps its rows and adds the two lineups side by side:
  starter, points and projection, with a check once a player's game is done.

### 3. Season story (champion phase only)

Build it from the `more-stats` calculations with `scope = year`, so each number matches the stats tab it
links to.

**"Season in review" section**, after the final standings: a grid of award cards. Each card shows one
winner, a line of detail, and a link to `/statistics/<tab>?season=<year>`.

| Award | From | Tab |
|---|---|---|
| Player MVP: most starter points for one team | per-season version of the MVP logic in `managers.ts` | scoring |
| Biggest player game | `playerGames(base, year, 1)` | scoring |
| Draft steal | `draftExtremes(...).steals[0]` | draft |
| Best trade | `tradeExtremes(tradeLedger(..., year))` | draft |
| Best lineup setter | top of `lineupEfficiency(base, year)` | lineups |
| Most points left on the bench | `lineupEfficiency` / `benchBlunders(base, year, 1)` | lineups |
| Biggest upset vs projections | `projectedUpsets(base, year, 1)` | luck |

**Each team's season on ESPN:** a new "On ESPN" group in `SeasonEndDetails` (`season-end.tsx`), so the
champion and last-place cards and every final-standings popover get it. It holds:
- that team's MVP
- its best and worst pick
- its best trade, if it made one
- its lineup efficiency and bench points

**Where it's built:** `getSeasonStory(year)` in `lib/playoffs/espn.ts` returns `{ awards, byTeam }`, using
`getRosters()` and the functions above. Scope rules (regular season vs. including playoffs) follow
whatever each stats tab already does.

### 4. Wiring and failure

- `app/page.tsx` loads the playoff page as today, then fetches `live` and `story` alongside it.
  - Each is wrapped like the existing `playoffs()` helper: on error, log only the error's name and pass
    `null`.
  - With `null`, the page renders as it does today.
- `PlayoffHomePage` takes `live` and `story` as optional props. `/playoff-preview` passes them for the
  live season, so the page can be checked there.
- `revalidate = 300` stays. ESPN changes every few hours, so 5 minutes is enough.

### Calls I made (check these)

- The bracket and ladder advance a whole week at a time, once ESPN calls all of that week's games final.
- The Sheet wins if it disagrees, which hasn't happened in any data checked.
- Only the home page fills from ESPN. The stats pages keep waiting for the Sheet.
- The live layer is a separate read of the current week, not an extension of `rosterBase`.
- A live ESPN game whose two managers don't match a bracket or ladder game from the rules is ignored
  and logged by name only. The bracket never shows a pairing the rules didn't produce.
- The awards list in §3. The user can swap any of them.
- Build on `more-stats`, which already has `main`'s home page and the ESPN code.

### Left to the builder

- Exact visuals within the existing shadcn/Tailwind/Geist system.
- Award card layout, and how the lineups fit the popover on mobile.
- Component boundaries.
- Whether "players left" counts players who are mid-game.

## Implementation order

1. Save this design as `docs/superpowers/specs/2026-12-20-home-espn-design.md` and commit it on
   `more-stats`. Then write the implementation plan (writing-plans).
2. Read the Next 16 docs in `node_modules/next/dist/docs/` on caching and revalidate (AGENTS.md).
3. Build `espnFinals` with vitest tests and the 2025 rule check. Report the result before building UI.
4. Build the live layer (`getLiveRound`), then the `GameLine` and `TaleOfTheTape` changes.
5. Build the season story (`getSeasonStory`), then the "Season in review" section and the "On ESPN" group.
6. Wire everything into `app/page.tsx` and `/playoff-preview` with the fallbacks.

## Verification

- **Tests:**
  - `espnFinals` reproduces 2025's playoff rows.
  - The Sheet wins over ESPN.
  - A week that's partly final adds nothing.
  - The live projection adds up: finished points plus remaining projections.
  - `pnpm test`, `pnpm lint` and `npx tsc --noEmit` all pass.
- **Live check today and next weekend:**
  - `/` and `/playoff-preview` render Round 1 in progress with scores, projections, players left and
    lineups.
  - After Week 15 goes final on ESPN, the semis appear before the Sheet upload.
- **Season story:** `/playoff-preview?year=2025&asOf=17` shows awards and each team's "On ESPN" group.
  Spot-check the numbers against `/statistics/*?season=2025`.
- **Fallback:** with ESPN loading forced to throw (temporarily), the page renders as on `main`.
- **Phone:** check a ~390px viewport. The lineups must not overflow the popover.
