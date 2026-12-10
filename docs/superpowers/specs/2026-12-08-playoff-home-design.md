# Playoff Home Page — Design & Prototype Plan

## Context

The League Huddle's home page ([app/page.tsx](app/page.tsx)) is static: a Vimeo hero, five section cards, and
power rankings from [lib/power-rankings.ts](lib/power-rankings.ts). It reads nothing from the database. Week 14
(the final regular-season week) is now; playoffs run weeks 15–17. The user wants several home-page redesigns
for the playoffs, prototyped so they can compare them and pick one to ship.

## Intent (from the conversation)

- **The page's job during the playoffs: four candidate goals, with concepts for each** (user). The user
  leaned toward *follow the bracket*, then asked for concepts covering every goal so they can compare:
  1. **Follow the bracket**: who's alive, this round's matchups, where each side goes next.
  2. **Feel the stakes**: a big event, storylines, the title on the line, eliminated teams called out.
  3. **Catch up on content**: a hub for recaps, replays and Andy posts, organized by round.
  4. **Shift through the weeks**: what the page leads with changes as the playoffs go on.
  Every concept still shows the bracket somewhere.
- **Scores land once per week**, after the week ends (Google Sheet upload, then `league.sync()`). No live
  scoreboard. **Playoff matchup rows arrive only with their scores** (user), so a round's matchups never
  exist in the DB before it's played. The page always works out upcoming matchups from the league rules
  below. That's exact rather than a guess, because the rules are deterministic.
- **Championship: 6 teams, 2 byes, re-seeded** (user, and 2025 agrees). Weeks 15/16/17. R1 is 3v6 and 4v5,
  with 1 and 2 on byes (a bye is a missing game row). R2 is 1 vs the lowest remaining seed and 2 vs the
  other. R3 is the final plus a 3rd-place game between the semi losers. (R1 losers also play placement
  games in weeks 16–17. Ignore them.)
- **Toilet bowl, seeds 7–12, "win and you move up, lose and you move down"** (user). Worked out from 2025,
  and it fits all three weeks exactly: **week 15 is 7v8, 9v10, 11v12; each later week's order is the
  three winners (top game first), then the three losers (top game first), paired 1v2, 3v4, 5v6. Points
  never matter** (corrected 2026-12-09: a wins-then-points reading also fit 2025 but was wrong). The **loser of
  the final week's 5v6 game is last place** (2025: Matt). It's a **ladder, not a tree**, and concepts must
  draw it as one.
- 2026's playoff weeks (15–17) already exist in `league.week`, and week 14 has 12 unscored rows. Phase
  detection needs no data changes. **No schema change and no config are needed.**
- **Approach chosen: A.** Prototypes are real pages in the app on real data, sharing one data layer, and
  2025 stands in for the playoff states 2026 hasn't reached yet. The winning prototype becomes `app/page.tsx`.

### Goals
- Six visually distinct home-page concepts covering the four goals, which the user can click through in every phase.
- One shared, correct playoff data layer that the winner ships on.
- The page advances on its own from the data. No manual switching.

### Non-goals
- Live or in-game scores, or an ESPN integration.
- Changing how scores get into the DB (Sheet upload plus sync stays).
- Reworking the stats pages.

### Anti-goals (a failure even if it "works")
- A bracket that's wrong or misleading: wrong seeds, a phantom matchup, a team shown alive that's out.
- Nothing usable on a phone (a wide bracket tree that just overflows).
- Making up Andy Schefter content. Only show the poster's real tweets (`getTweets()` in [lib/tweets.ts](lib/tweets.ts)).
- Deleting existing sections. Video, section cards and power rankings move below the playoff content.

## Constraints

- Next.js 16.2.4 has breaking changes. Read `node_modules/next/dist/docs/` (01-app) before writing route,
  searchParams or caching code (AGENTS.md).
- The whole site sits behind the login gate ([proxy.ts](proxy.ts)). Preview routes are gated too, which is fine.
- DB is Neon. Schema changes would have to go to main **and** the preview-branch DB. This design needs none.
- Stats pages rebuild at most every 5 minutes (`revalidate = 300` in [app/statistics/layout.tsx](app/statistics/layout.tsx)).
  The home page will now read the DB, so it needs the same treatment.
- The playoff-race simulation is slow and is cached via `unstable_cache` in [app/statistics/_lib/data.ts](app/statistics/_lib/data.ts)
  (`getCurrentRace`). Reuse it. Never re-run it per request.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Concepts as in-app preview routes on one shared data layer, with `?year`/`?asOf` overrides; 2025 data stands in for unreached phases | Slower first look, because the data layer comes first. But layouts meet real names, scores and edge cases, and the winner ships as-is |
| B | Throwaway HTML mockups, made-up data | Fastest to compare. Nothing reusable, and it hides real data problems |
| C | B, then build the winner | Two passes. The winner is built twice |

## Design

### 1. Data layer: `lib/playoffs.ts` (server-only)

One function, `getPlayoffHome({ year?, asOf? })`, built on `getStats()` / `getLeague()` from
[app/statistics/_lib/data.ts](app/statistics/_lib/data.ts) and helpers in [app/statistics/_lib/stats.ts](app/statistics/_lib/stats.ts)
(`standings`, `playoffSeeds`, `playedSides`, `seasonResults`). Returns:

- **`phase`**, worked out from which weeks are scored. Because results and the next matchups arrive
  together, each phase shows "last round's results plus this round's matchups":
  `"regular"` (more than one regular-season week unscored, so today's home page) | `"clinching"` (only the
  final regular-season week unscored) | `{ round: 1|2|3 }` (that round is up next, and earlier rounds are
  scored) | `"champion"` (week 17 scored).
- **`seeds`**: 1–12 from `standings` and `playoffSeeds` over regular-season sides, with manager, alias/logo
  (`TEAMS` in lib/power-rankings.ts), record, PF and a division-winner flag.
- **`bracket`** (championship): rounds → games → two slots `{manager, seed, points|null, won|null}` plus byes.
  Built from the rules in Intent (re-seeded). Scored rows fill in points and winners. Rounds not yet
  reached show TBD slots, labelled with what feeds them where that's known (e.g. "1 vs lowest remaining").
  The 3rd-place game goes in round 3.
- **`toiletBowl`**: a **ladder**. For each week: the six positions in order, each game (1v2/3v4/5v6) with
  points/winner, and each team's movement (↑/↓). Built with the ranking rule in Intent. `lastPlace` is set
  once week 17 is scored. A pure function, `toiletLadder(seeds7to12, scoredSides)`, is easy to test.
- **Rule check (builder's first task):** run both rules on 2025 and confirm they reproduce every week
  15–17 game in the DB (championship: Robert/Max advance, James champion, Robert 3rd. Toilet: the pairings
  listed in Intent, Matt last). If any game doesn't match, stop and report. Don't adjust the rules quietly.
- **`clinching`** (phase "clinching" only): per team, odds of the playoffs, a bye and the toilet bowl, plus
  clinched/eliminated flags. Live odds come from `getCurrentRace()`. Replay odds are rebuilt from the DB with
  the exported `raceFromInput`, using the replayed year's own format (6 spots, 2 byes), and cached the same
  way (user: "easy to reconstruct from the db"). The bracket and ladder are drawn from *current* seeds
  and labelled "if the season ended today".
- **`context`** per matchup: season head-to-head and all-time head-to-head (from sides), latest power rank
  (Logan/Andy) and blurb from `POWER_RANKINGS`, regular-season PPG. Only what concepts actually render.

**`asOf` override (used by prototypes):** `asOf = N` acts as if only weeks ≤ N are uploaded. Game rows
after week N are **dropped** for playoff weeks (they wouldn't exist yet) and **un-scored** for regular weeks
(those rows exist ahead of time, as week 14 shows now). That lets 2025 replay every phase as 2026 will
see it: 13 = clinching, 14 = R1 up next, 15 = R2, 16 = final, 17 = champion.

**Context for 2025 replays** *(my call)*: power ranks/blurbs, replays and tweets exist only for 2026. On
2025 replays those pieces stay empty or hidden, and the prototype bar says "2025 sample: no power
rankings or media that year". Don't show 2026 content next to 2025 games.

### 2. Prototype routes

- `app/playoff-preview/page.tsx`: an index with a grid of the 6 concepts (grouped by goal) × 5 phases (clinching, R1, R2,
  final, champion), each `?year=2025&asOf=N`, plus "live (2026)" with no params.
- `app/playoff-preview/[concept]/page.tsx`: renders concept `a`–`f` with the data layer and overrides.
- Concept components live in `app/playoff-preview/_concepts/{a..f}.tsx`. Shared pieces (team chip with
  logo/seed/record, matchup card, mini bracket, toilet-bowl block, "existing home content" block reusing
  the current video/cards/power rankings) live in `app/_components/playoffs/`.
- A thin sticky "prototype bar" on preview pages switches concept and phase.

### 3. Six concepts across the four goals (each must handle every phase and mobile)

*Goal 1: follow the bracket*

**A. "The Bracket"**: a classic tree as the hero. Both halves converge on a trophy in the middle (desktop:
mirrored left/right; mobile: stacked rounds you swipe horizontally, snapping to the current round). The
current round is outlined. Upcoming games show seeds, records and power rank; played games show scores,
with the loser struck through. The toilet bowl sits underneath as a ladder of six rungs × three weeks, with
lines tracing each team up or down toward "Last Place" at the bottom. Existing home content follows below.

**B. "This Week's Matchups"**: the hero is the current round's games as big head-to-head cards (logos,
seeds, record, PPG, season and all-time H2H, both power-rank blurbs). A thin full-bracket strip below gives
the path, and a "Meanwhile, at the bottom" card shows the toilet-bowl game(s). It reads like a game-day
preview, and in the final state the cards flip to results.

**C. "Road to the Title"**: one lane per team, seed → R1 → Semis → Final → 🏆. Eliminated lanes go grey
with an "Out in Round N" stamp. The six toilet-bowl teams show as a ranked list with ↑/↓ movement each
week, and the bottom rung is labelled 🚽 Last Place. It's naturally vertical, so it's the most
phone-friendly, and it shows everyone's fate at once.

*Goal 2: feel the stakes*

**D. "The Stakes"**: a TV-broadcast look (dark panel, big type, round banner such as "SEMIFINALS · WEEK
16"). The hero is this week's biggest stake: a title shot, a first-ever title, a rematch, a team one loss
from last place. A tale of the tape (records, PPG, all-time H2H, playoff history from `seasonResults` /
`playoffCounts`), a past-champions strip, eliminated teams stamped "ELIMINATED · Round N", and the
trophy-vs-toilet pairing for the final. **Storylines are templated factual lines computed from the data**
(e.g. "James is going for back-to-back titles", "these two met in Week 9: Max won by 12"). No
AI-written commentary and no made-up Andy text. A compact bracket sits below the hero.

*Goal 3: catch up on content*

**E. "Playoff Central"**: a compact bracket strip on top, then tabs per round (Clinching week, Round 1,
Semis, Final). Each tab collects that week's Andrew's recap (`public/andrew-recaps/`), weekly replays
(`getReplayWeeks()` in [lib/weekly-replays.ts](lib/weekly-replays.ts)), real Andy posts from that week
(`getTweets()`, filtered by date), and that week's power rankings. Empty tabs say "coming after Week N".
(On 2025 replays it will be mostly empty, so judge it on live 2026.)

*Goal 4: shift through the weeks*

**F. "Week by Week"**: one page whose lead block changes with the phase, built from the other concepts'
pieces:
- **clinching:** race-odds hero (who's in, who's fighting, who's headed for the bowl)
- **Round 1:** matchup cards (B)
- **semis:** the full bracket (A)
- **final:** two face-offs side by side, 🏆 title game and 🚽 last-place game
- **champion:** a coronation hero (logo, playoff path, final score) with last place underneath

The rest of the page stays steady.

Phase treatment common to all: **clinching** shows the "if the season ended today" bracket and ladder with
odds and clinched/eliminated badges. **Round N** shows last round's results plus this round's matchups,
with "results after Week N". **Champion** gives the champion a hero treatment (logo, path, final score),
plus the last-place team.

### Review outcome (2026-12-09)

Two candidates remain in the preview: **A, "The Bracket"**, and **A + D, "The Bracket + Details"**. B, C, E and F were cut.
- The page only takes over once the playoffs begin, so there is no clinching-week phase.
- The toilet bowl marks teams that are safe from last place, and it gets a last-place banner to match the champion's.
- A + D keeps "Knocked out" and "Past champions" from D. The stakes text (the dark panel, the storylines and the
  coronation) is gone. Seed, record, points per game, all-time wins against each other and titles appear only when
  someone clicks a matchup in the bracket (a popover).

**Winner: A + D, "The Bracket + Details"** (picked 2026-12-09). It now lives at `app/_components/playoffs/playoff-home.tsx`,
and `app/page.tsx` renders it whenever the live season's phase isn't `regular`. If the playoff data can't be read,
the page falls back to the regular home page. Concept A and the concept switcher are deleted.
`/playoff-preview` stays for now: it renders the shipped page live or replayed on 2025, so it can be checked before
the playoffs reach the home page. Delete it once it's no longer needed.

**Final standings** (added 2026-12-10, champion phase only): places 1–12.
- 1–4 come from the title game and the 3rd-place game.
- 5–6 go to the Round 1 losers. Through 2025 their Week 16 + 17 points total decided it; from 2026, only their Week 16 game.
- 7–12 come from the toilet bowl's Week 17 placement games: the top game for 7th/8th, the middle for 9th/10th, the bottom for 11th/12th. The ladder's final column follows the same order.

### 4. Shipping the winner (after the user picks)

Move the chosen concept into `app/page.tsx` behind the phase check (`"regular"` keeps today's home page),
add `revalidate` per the Next 16 docs, and delete `app/playoff-preview/` and the unused concepts.

### Calls I made (check these)
- Upcoming matchups are always computed from the rules, since rows only arrive with scores.
- The toilet-bowl ranking rule, worked out from 2025. Last place is the loser of week 17's 5v6 game.
- 2025 replays leave out 2026-only content rather than mixing years.
- Six concepts: bracket (A tree, B matchup cards, C lanes), stakes (D), content (E), shifting (F). D's storylines are templated from data, not written by AI.
- Preview routes are temporary and get deleted once a winner ships.

### Left to the builder
Exact visuals (within the existing shadcn/Tailwind/Geist system, grayscale tokens plus `--highlight`), the
mobile bracket interaction, which context stats make each card, and component boundaries.

## Implementation order

1. Save this design to `docs/superpowers/specs/2026-12-08-playoff-home-design.md` and commit it on `playoff-site`.
   Save the league's playoff rules (re-seed, toilet ladder, matchups arriving with scores) to memory.
2. Read the Next 16 docs (routing, searchParams, caching/revalidate).
3. Build `lib/playoffs.ts`, then the rule check: both rules must reproduce every 2025 week 15–17 game.
   Write it as a small script or test, and report the result before building any UI.
4. Shared components, then concepts A–F (F last, since it reuses pieces of A, B and D), then the preview index and the prototype bar.
5. The user reviews and picks, and then step 4 of the Design (ship the winner).

## Verification

- Rule check: on 2025, the championship rules reproduce R1/R2/final and match `seasonResults` (James
  champion, Whieldon runner-up, Robert 3rd). The toilet ladder reproduces all nine bowl games and names
  Matt last.
- Each concept × phase link on `/playoff-preview` renders with no errors in `npm run dev`. Check desktop and
  a ~390px viewport with the `run` skill/browser.
- `?year` omitted (2026 live) shows the "clinching" phase now (week 14 unscored), with odds from the cached race.
- `npm run build` and lint pass.
