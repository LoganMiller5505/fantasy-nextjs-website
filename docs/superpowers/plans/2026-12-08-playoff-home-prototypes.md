# Playoff Home Prototypes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One shared playoff data layer (bracket, toilet-bowl ladder, phase) and six home-page concepts (A–F) at `/playoff-preview`. Each concept can be viewed live (2026) or replayed on 2025 data.

**Architecture:** The league rules are pure, tested functions in `lib/playoffs/` (no `server-only` and no DB), and 2025's real results act as fixtures. A server-only assembler, `getPlayoffHome()`, combines them with `getStats()`, the cached playoff race, power rankings and content. Concepts are server components under `app/playoff-preview/_concepts/`, built from shared pieces in `app/_components/playoffs/`.

**Tech Stack:** Next.js 16.2.4 (App Router; `searchParams` is a Promise), React 19, Tailwind v4, shadcn on base-ui, Neon via `@neondatabase/serverless`, pnpm. Vitest is new, a dev dependency for the pure rules.

**Spec:** `docs/superpowers/specs/2026-12-08-playoff-home-design.md`

## Global Constraints

- Read `node_modules/next/dist/docs/01-app/` (03-layouts-and-pages, 08-caching, 09-revalidating) before writing route or caching code.
- No schema changes and no new config tables. Upcoming playoff matchups are **computed from the rules**, never read from the DB.
- Championship: seeds 1–6, R1 is 3v6 and 4v5 (1 and 2 on byes). R2 is **re-seeded**: 1 plays the lowest remaining seed, 2 plays the other. Week 17 has the title game and a 3rd-place game between the semi losers.
- Toilet bowl, seeds 7–12: each week, rank by bowl wins, then total bowl points (seed before any bowl game), then pair 1v2, 3v4, 5v6. The loser of week 17's 5v6 game is last place.
- Never show made-up Andy Schefter text. Tweets only come from `getTweets()`. D's storylines are fixed templates filled in with data.
- Never re-run the playoff-race simulation per request. Live odds come from `getCurrentRace()` in `app/statistics/_lib/data.ts`. Replay odds (`asOf` inside the regular season) are rebuilt from the DB with the exported `raceFromInput(format, season, remaining)` in `app/statistics/_lib/playoff-race.ts`, using the replayed year's own format (`spots: 6, byes: 2`). They're cached with `unstable_cache` keyed by `["playoff-home-race", STATS_BUILD, year, asOf]`.
- 2026-only context (POWER_RANKINGS, replays, recaps, tweets) is never shown on a 2025 replay. Hide it, and the prototype bar says "2025 sample: no power rankings or media that year".
- Existing home sections (video, section cards, power rankings) appear below the playoff content in every concept.
- Every concept is usable at a 390px viewport.
- `app/page.tsx` is not modified in this plan. Shipping the winner is a separate follow-up.

## Review Focus

- **Teams with no logo in `TEAMS`** (2025's Cali and Nick): the team chip falls back to initials, with no broken image. Tested in Task 6 by rendering the 2025 replay pages.
- **A 6-seed upset in R1:** re-seeding sends the 6 seed to play seed 1 in R2. Pinned by the `reseeds when 6 wins` test in Task 2.
- **Bowl ties on wins and points:** the order falls back to seed, so pairings are stable. Pinned by the `ladder tie falls back to seed` test in Task 3.
- **Bad `?asOf` / `?year` values** (non-numeric, out of range, a year without data): clamp to a valid value or fall back to live, never a 500. Pinned by the `parsePreviewParams` test in Task 4.
- **Live 2026 right now (week 14 unscored):** phase is `clinching`, odds come from the cached race, and the bracket is labelled "if the season ended today". Checked in Task 5 Step 4.

---

## File Structure

| File | Responsibility |
|---|---|
| `vitest.config.ts` | Vitest with `@` alias to repo root |
| `lib/playoffs/types.ts` | Shared types (below) |
| `lib/playoffs/seeds.ts` | `seedTable()`: regular-season seeds 1–12 |
| `lib/playoffs/bracket.ts` | `buildBracket()`: the championship rules |
| `lib/playoffs/ladder.ts` | `buildLadder()`: toilet-bowl rules |
| `lib/playoffs/phase.ts` | `phaseOf()`, `leagueAsOf()`, `parsePreviewParams()` |
| `lib/playoffs/context.ts` | `headToHead()`, `storylines()` |
| `lib/playoffs/fixtures-2025.ts` | 2025 regular-season standings and weeks 15–17 as `Side[]`, for tests |
| `lib/playoffs/*.test.ts` | Unit tests |
| `lib/playoffs/content.ts` | server-only: recaps, replays and tweets per playoff week |
| `lib/playoffs/index.ts` | server-only: `getPlayoffHome()` |
| `app/_components/playoffs/*.tsx` | team-chip, matchup-card, bracket-tree, bracket-strip, ladder, lanes, home-extras |
| `app/playoff-preview/page.tsx` | Index grid of concepts × phases |
| `app/playoff-preview/[concept]/page.tsx` | Renders one concept |
| `app/playoff-preview/_concepts/{a..f}.tsx` | The six concepts |
| `app/playoff-preview/_components/prototype-bar.tsx` | Sticky concept and phase switcher |

## Shared types (`lib/playoffs/types.ts`, created in Task 1)

```ts
import type { Division } from "@/lib/league"
export type Seed = { seed: number; manager: string; wins: number; losses: number; pf: number; division: Division | null; divisionWinner: boolean }
export type Slot = { manager: string | null; seed: number | null; points: number | null; won: boolean | null; feed?: string } // feed: "Winner of 4 v 5", "Lowest remaining seed"
export type Matchup = { a: Slot; b: Slot; kind: "round" | "title" | "third" }
export type RoundStatus = "played" | "next" | "later"
export type BracketRound = { round: 1 | 2 | 3; week: number; label: string; status: RoundStatus; games: Matchup[]; byes: Slot[] }
export type Bracket = { rounds: BracketRound[]; champion: string | null; runnerUp: string | null; third: string | null; outIn: Record<string, 1 | 2 | 3> }
export type Rung = { position: number; manager: string; seed: number; wins: number; losses: number; points: number; move: "up" | "down" | null }
export type LadderWeek = { week: number; status: RoundStatus; order: Rung[]; games: Matchup[] } // order = ranking going into the week
export type Ladder = { weeks: LadderWeek[]; standing: Rung[]; lastPlace: string | null }
export type Phase = { kind: "regular" } | { kind: "clinching" } | { kind: "round"; round: 1 | 2 | 3 } | { kind: "champion" }
```

---

### Task 1: Vitest, shared types, seeds, 2025 fixture

**Files:**
- Create: `vitest.config.ts`, `lib/playoffs/types.ts`, `lib/playoffs/seeds.ts`, `lib/playoffs/fixtures-2025.ts`, `lib/playoffs/seeds.test.ts`
- Modify: `package.json` (add `"test": "vitest run"`)

**Interfaces:**
- Consumes: `Side`, `standings`, `playoffSeeds` from `app/statistics/_lib/stats.ts` (pure, type-only import of `@/lib/league`).
- Produces: `seedTable(regularSides: Side[], division: (m: string) => Division | null): Seed[]`. Exports `SIDES_2025: Side[]` (every 2025 side, regular and playoff) and `DIVISION_2025` from the fixture file.

- [ ] **Step 1: Install and configure Vitest.** Run `pnpm add -D vitest`. `vitest.config.ts` uses `defineConfig` from `vitest/config`, `test.environment: "node"` and `test.alias: { "@/": new URL("./", import.meta.url).pathname }`. Add the `test` script.
- [ ] **Step 2: Build the fixture.** Pull 2025 from the DB with a throwaway script (`node --env-file=.env.local`, read-only SELECT, the same joins as `getLeague`). Run it through the same mapping as `playedSides` and write the result as a literal `SIDES_2025` in `fixtures-2025.ts`, with a header comment saying it was generated and from what query. Delete the script afterwards. Divisions: East James/Logan/Matt/Robert, North Andy/Landon/Max/Nick, South Cali/Dillon/Ethan/Whieldon.
- [ ] **Step 3: Write the failing test** `seeds.test.ts`:

```ts
test("2025 seeds", () => {
  const seeds = seedTable(SIDES_2025.filter((s) => !s.playoff), (m) => DIVISION_2025[m])
  expect(seeds.map((s) => s.manager)).toEqual(["Whieldon","James","Max","Dillon","Robert","Logan","Ethan","Andy","Cali","Nick","Matt","Landon"])
  expect(seeds[2]).toMatchObject({ seed: 3, wins: 8, losses: 6, divisionWinner: true })
  expect(seeds[3].divisionWinner).toBe(false)
})
```

- [ ] **Step 4:** `pnpm test`. Expected: FAIL, `seedTable` not defined.
- [ ] **Step 5: Implement `seedTable`** with `standings` + `playoffSeeds`, mapping to `Seed`.
- [ ] **Step 6:** `pnpm test`. Expected: PASS.
- [ ] **Step 7: Commit** `feat(playoffs): vitest, shared types, seed table with 2025 fixture`.

### Task 2: Championship bracket

**Files:** Create `lib/playoffs/bracket.ts` and `lib/playoffs/bracket.test.ts`

**Interfaces:**
- Consumes: `Seed`, `Side`, `Week` (from `@/lib/league`).
- Produces: `buildBracket(seeds: Seed[], playoffSides: Side[], playoffWeeks: Week[]): Bracket`. `playoffWeeks` is sorted ascending and has length 3. Sides in non-bracket games, such as R1 losers' placement games, are ignored.

- [ ] **Step 1: Write the failing tests.**

```ts
const weeks = [15,16,17].map((w) => ({ year: 2025, week_no: w, label: `P${w}`, is_playoff: true, is_double_week: w === 17 }))
const seeds = seedTable(/* as Task 1 */)
const upTo = (n: number) => SIDES_2025.filter((s) => s.playoff && s.week_no <= n)

test("2025 full bracket", () => {
  const b = buildBracket(seeds, upTo(17), weeks)
  const names = (r: number) => b.rounds[r].games.map((g) => [g.a.manager, g.b.manager])
  expect(names(0)).toEqual([["Max","Logan"],["Dillon","Robert"]])   // a = better seed
  expect(b.rounds[0].byes.map((s) => s.manager)).toEqual(["Whieldon","James"])
  expect(names(1)).toEqual([["Whieldon","Robert"],["James","Max"]])
  expect(b.rounds[2].games.find((g) => g.kind === "title")).toMatchObject({ a: { manager: "Whieldon", won: false }, b: { manager: "James", won: true } })
  expect(b).toMatchObject({ champion: "James", runnerUp: "Whieldon", third: "Robert" })
  expect(b.outIn).toMatchObject({ Logan: 1, Dillon: 1, Max: 2 })
})

test("before R1: matchups from seeds, later rounds are feeds", () => {
  const b = buildBracket(seeds, [], weeks)
  expect(b.rounds.map((r) => r.status)).toEqual(["next","later","later"])
  expect(b.rounds[0].games[0].a.points).toBeNull()
  expect(b.rounds[1].games[0].a.manager).toBe("Whieldon")
  expect(b.rounds[1].games[0].b).toMatchObject({ manager: null, feed: "Lowest remaining seed" })
})

test("after R1: semis are exact", () => {
  const b = buildBracket(seeds, upTo(15), weeks)
  expect(b.rounds[1].status).toBe("next")
  expect(b.rounds[1].games.map((g) => [g.a.manager, g.b.manager])).toEqual([["Whieldon","Robert"],["James","Max"]])
})

test("reseeds when 6 wins", () => {
  // Swap the R1 results so Logan (6) and Dillon (4) win
  const flipped = upTo(15).map((s) => ["Logan","Max","Dillon","Robert"].includes(s.manager) ? { ...s, win: !s.win } : s)
  const b = buildBracket(seeds, flipped, weeks)
  expect(b.rounds[1].games.map((g) => [g.a.manager, g.b.manager])).toEqual([["Whieldon","Logan"],["James","Dillon"]])
})
```

- [ ] **Step 2:** `pnpm test bracket`. Expected: FAIL.
- [ ] **Step 3: Implement `buildBracket`.** Work out each round's pairings from the rules (Global Constraints), not from the sides. Then attach `points`/`won` from a side matching `(week_no, manager, opponent)`. A round is `played` if all its games have sides, `next` for the first unplayed round, and `later` after that. A later round's unknown slots get `feed` text: "Winner of 4 v 5" style labels for R2 before R1 is played, "Lowest remaining seed" / "Other semifinal winner", and "Semifinal winner" / "Semifinal loser" for the final and 3rd-place games.
- [ ] **Step 4:** `pnpm test bracket`. Expected: PASS. Also confirm `champion`/`runnerUp`/`third` match `seasonResults` for 2025 (James/Whieldon/Robert). **If any 2025 game doesn't reproduce, stop and report to the user. Don't adjust the rules.**
- [ ] **Step 5: Commit** `feat(playoffs): championship bracket rules`.

### Task 3: Toilet-bowl ladder

**Files:** Create `lib/playoffs/ladder.ts` and `lib/playoffs/ladder.test.ts`

**Interfaces:**
- Consumes: `Seed`, `Side`, `Week`.
- Produces: `buildLadder(seeds: Seed[], playoffSides: Side[], playoffWeeks: Week[]): Ladder`, using seeds 7–12.

- [ ] **Step 1: Write the failing tests.**

```ts
test("2025 ladder reproduces all nine games", () => {
  const l = buildLadder(seeds, upTo(17), weeks)
  const pairs = (i: number) => l.weeks[i].games.map((g) => [g.a.manager, g.b.manager])
  expect(pairs(0)).toEqual([["Ethan","Andy"],["Cali","Nick"],["Matt","Landon"]])
  expect(pairs(1)).toEqual([["Andy","Nick"],["Matt","Ethan"],["Cali","Landon"]])
  expect(pairs(2)).toEqual([["Andy","Ethan"],["Nick","Landon"],["Matt","Cali"]])
  expect(l.lastPlace).toBe("Matt")
  expect(l.weeks[1].order.map((r) => r.manager)).toEqual(["Andy","Nick","Matt","Ethan","Cali","Landon"])
})

test("next week's pairing is exact after scores land", () => {
  const l = buildLadder(seeds, upTo(16), weeks)
  expect(l.weeks[2].status).toBe("next")
  expect(l.weeks[2].games.map((g) => [g.a.manager, g.b.manager])).toEqual([["Andy","Ethan"],["Nick","Landon"],["Matt","Cali"]])
  expect(l.lastPlace).toBeNull()
})

test("ladder tie falls back to seed", () => {
  // Every bowl side in week 15 scored 100: wins split, points tie, so the order is winners by seed then losers by seed
  const even = upTo(15).filter((s) => seeds.findIndex((x) => x.manager === s.manager) >= 6).map((s) => ({ ...s, pf: 100 }))
  const l = buildLadder(seeds, even, weeks)
  expect(l.weeks[1].order.map((r) => r.seed)).toEqual([8, 10, 11, 7, 9, 12])
})
```

- [ ] **Step 2:** `pnpm test ladder`. Expected: FAIL.
- [ ] **Step 3: Implement `buildLadder`.** For each week, rank the six by bowl wins (desc), then bowl points (desc), then seed (asc). Pair positions 1v2, 3v4, 5v6, with `a` = the higher position. Only count games where both sides are in the bowl and the pairing matches. `move` compares a team's position with the previous week's order. `standing` is the order after the last played week, and `lastPlace` is the loser of week 17's 5v6 game.
- [ ] **Step 4:** `pnpm test ladder`. Expected: PASS. (Same stop-and-report rule as Task 2.)
- [ ] **Step 5: Commit** `feat(playoffs): toilet-bowl ladder rules`.

### Task 4: Phase, as-of truncation, preview params

**Files:** Create `lib/playoffs/phase.ts` and `lib/playoffs/phase.test.ts`

**Interfaces:**
- Produces:
  - `phaseOf(league: League, year: number): Phase`. `regular` while more than one regular-season week of `year` has unscored games. `clinching` while only the last regular week does. `round N` when weeks before playoff week N are scored and week N has no scored games. `champion` when the final playoff week is scored.
  - `leagueAsOf(league: League, year: number, asOf: number | null): League`. Drops every year > `year`. For `year`, drops playoff-week games with week > asOf and nulls regular-week points with week > asOf. `null` means unchanged.
  - `parsePreviewParams(sp: Record<string, string | string[] | undefined>, years: number[]): { year: number | null; asOf: number | null }`. `year` must be in `years` (else null = live). `asOf` must be an integer in 1..17 (else null).

- [ ] **Step 1: Write the failing tests.** Build a minimal `League` from the 2025 fixture: weeks 1–17 of 2025 (15–17 playoff), plus a 2026 with weeks 1–17 where week 14 has rows with `points: null` and 15–17 have none.

```ts
test("phases", () => {
  expect(phaseOf(league2026Now, 2026)).toEqual({ kind: "clinching" })
  expect(phaseOf(leagueAsOf(full, 2025, 13), 2025)).toEqual({ kind: "clinching" })
  expect(phaseOf(leagueAsOf(full, 2025, 14), 2025)).toEqual({ kind: "round", round: 1 })
  expect(phaseOf(leagueAsOf(full, 2025, 16), 2025)).toEqual({ kind: "round", round: 3 })
  expect(phaseOf(leagueAsOf(full, 2025, 17), 2025)).toEqual({ kind: "champion" })
  expect(phaseOf(leagueAsOf(full, 2025, 10), 2025)).toEqual({ kind: "regular" })
})
test("asOf drops playoff rows but keeps regular rows unscored", () => {
  const l = leagueAsOf(full, 2025, 13)
  expect(l.games.some((g) => g.year === 2025 && g.week_no === 15)).toBe(false)
  expect(l.games.filter((g) => g.year === 2025 && g.week_no === 14).every((g) => g.points === null)).toBe(true)
  expect(l.teams.every((t) => t.year <= 2025)).toBe(true)
})
test("parsePreviewParams", () => {
  expect(parsePreviewParams({ year: "2025", asOf: "15" }, [2024, 2025, 2026])).toEqual({ year: 2025, asOf: 15 })
  expect(parsePreviewParams({ year: "1999", asOf: "x" }, [2025])).toEqual({ year: null, asOf: null })
  expect(parsePreviewParams({ year: ["2025", "2026"], asOf: "99" }, [2025])).toEqual({ year: null, asOf: null })
})
```

- [ ] **Step 2:** `pnpm test phase`. Expected: FAIL.
- [ ] **Step 3: Implement** the three functions.
- [ ] **Step 4:** `pnpm test`. Expected: all PASS.
- [ ] **Step 5: Commit** `feat(playoffs): phase detection and as-of replay`.

### Task 5: Context, storylines, content and the `getPlayoffHome` assembler

**Files:**
- Create: `lib/playoffs/context.ts`, `lib/playoffs/context.test.ts`, `lib/playoffs/content.ts`, `lib/playoffs/index.ts`, and a throwaway `scripts/playoff-home-check.ts`, deleted at the end of the task.

**Interfaces:**
- Produces (context.ts, pure):
  - `headToHead(sides: Side[], a: string, b: string, year: number): { season: [number, number]; allTime: [number, number]; last: { year: number; week: number; winner: string; margin: number } | null }`. Counts are wins for `a`.
  - `storylines(input: { matchups: Matchup[]; sides: Side[]; year: number; champions: Record<number, string>; ladder: Ladder; phase: Phase }): string[]`. Uses only these templates, in this order, with no others:
    - `"{m} is going for back-to-back titles"`: m is alive and last year's champion.
    - `"{m} is chasing a first title"`: m is alive in round ≥ 2 and has never been champion.
    - `"{a} and {b} met in Week {w}: {winner} won by {margin}"`: a current matchup's most recent meeting this season.
    - `"{a} leads the all-time series {w}-{l}"`: the leader of a current matchup with ≥ 3 meetings.
    - `"{m} is one loss from last place"`: the 5th-position team going into week 17.
- Produces (content.ts, server-only):
  - `getPlayoffContent(year: number): RoundContent[]`, where `RoundContent = { week: number; label: string; recap: { slug: string; href: string } | null; replays: ReplayVideo[]; tweets: Tweet[] }` for weeks 14–17.
  - Tab week W holds the replays from `public/weekly-replays/{W-1}`, the recap folder whose slug range covers W-1 (`"1-2"` covers 1 and 2; href `/andrews-recaps#{slug}`; check how the recaps page anchors and match it), and tweets dated Tuesday of week W through the next Monday.
  - Dates come from `const WEEK_14_TUESDAY: Record<number, string> = { 2026: "2026-12-08" }`, plus 7 days per later week.
  - Any year not in that map returns empty content.
- Produces (index.ts, server-only):
  - `getPlayoffHome(opts: { year: number | null; asOf: number | null }): Promise<PlayoffHome>`, where `PlayoffHome = { year: number; live: boolean; phase: Phase; seeds: Seed[]; bracket: Bracket; ladder: Ladder; odds: RaceRow[] | null; ranks: Record<string, { rank: number; blurb?: string }> | null; champions: Record<number, string>; storylines: string[]; content: RoundContent[]; sides: Side[] }`.
  - Here `RaceRow` = `NonNullable<Awaited<ReturnType<typeof getCurrentRace>>>["rows"][number]`.
- Assembly:
  - `year` defaults to `latestYear`. Live means `year === latestYear && asOf === null`.
  - League is `leagueAsOf(getStats().league, year, asOf)`, then `playedSides`.
  - Seeds come from the regular-season sides of `year`.
  - `odds` (phase `clinching` only, else null): when live, `getCurrentRace()` rows. When replaying, `raceFromInput({ year, managers, division, spots: 6, byes: 2 }, season, remaining)?.rows`. Here `season` is the year's regular-season sides with week ≤ asOf, and `remaining` is the year's regular-season games after asOf, one row per game (`manager < opponent`). Wrap it in `unstable_cache` per Global Constraints.
  - `ranks` come from the latest `POWER_RANKINGS` week via `getRankings` only when live, else null.
  - `champions` come from `seasonResults` (finished seasons before `year`).
  - `content` is only fetched when live.

- [ ] **Step 1: Write the failing tests** for `headToHead` and `storylines` on the 2025 fixture:
  - `headToHead(SIDES_2025, "Andy", "Ethan", 2025).season` equals Andy's 2025 wins/losses vs Ethan, counted from the fixture in the test.
  - The `storylines` test at 2025 asOf 16 (final up next) includes `"Matt is one loss from last place"`.
  - It includes `"Whieldon is chasing a first title"` when `champions = { 2024: "Ethan" }`. (Use whatever 2024's real champion is per `seasonResults`, and assert the back-to-back line is absent unless they're alive.)
- [ ] **Step 2:** `pnpm test context`. Expected: FAIL.
- [ ] **Step 3: Implement** `headToHead` and `storylines`. Then `pnpm test`. Expected: PASS.
- [ ] **Step 4: Implement `content.ts` and `index.ts`.** Then write the check script, which prints `phase`, the bracket round pairings and ladder pairings for live, for 2025 asOf 14/15/16/17, and the number of odds rows for live. Run it with `pnpm dlx tsx --env-file=.env.local scripts/playoff-home-check.ts`. `server-only` throws outside Next, so give the script a `--conditions=react-server` flag, or stub it; use whichever works and note it in the commit. Expected:
  - live: `clinching` with 12 odds rows
  - 2025 asOf 13: `clinching` with 12 odds rows, and every team that made 2025's top 6 has playoffs > 0
  - 2025 asOf 14: `round 1`, R1 = Max–Logan and Dillon–Robert
  - asOf 17: `champion`, champion James, lastPlace Matt
- [ ] **Step 5:** Delete the script. Commit `feat(playoffs): context, storylines, content and getPlayoffHome`.

### Task 6: Shared components, preview routes and Concept A ("The Bracket")

**Files:**
- Create:
  - `app/_components/playoffs/team-chip.tsx`, `matchup-card.tsx`, `bracket-tree.tsx`, `bracket-strip.tsx`, `ladder.tsx`, `home-extras.tsx`
  - `app/playoff-preview/page.tsx`, `app/playoff-preview/[concept]/page.tsx`
  - `app/playoff-preview/_components/prototype-bar.tsx`, `app/playoff-preview/_concepts/a.tsx`

**Interfaces:**
- Every concept is `export default function Concept(props: { home: PlayoffHome }): JSX.Element` (a server component).
- `[concept]/page.tsx`:
  - signature: `Page(props: PageProps<'/playoff-preview/[concept]'>)`
  - awaits `params`/`searchParams`
  - calls `notFound()` for concepts outside `a`–`f`
  - uses `parsePreviewParams` and `getPlayoffHome`
  - renders `<PrototypeBar>` then the concept
  - concepts are mapped as `const CONCEPTS = { a: { goal: "Follow the bracket", name: "The Bracket", Component } , … }`. Use a static import map, with B–F added in later tasks.
- Component props:
  - `TeamChip({ manager, seed, sub? })`: logo from `TEAMS[manager]` when present, else a circle with initials.
  - `HomeExtras()`: the current home page's video, section cards and power rankings, moved out of `app/page.tsx` by copying, not by editing `app/page.tsx`.
  - `BracketTree({ bracket })`, `BracketStrip({ bracket })`, `Ladder({ ladder })`, `MatchupCard({ matchup, home })`.

- [ ] **Step 1:** Read `node_modules/next/dist/docs/01-app/01-getting-started/03-layouts-and-pages.md` (`searchParams`, `PageProps`) and `08-caching.md`. Add `export const revalidate = 300` to both preview pages if the docs confirm it applies alongside `searchParams`; otherwise leave them dynamic.
- [ ] **Step 2: Build the shared components, the index and `PrototypeBar`.**
  - **Index:** for each concept (grouped by goal), links for "Live (2026)" plus 2025 replays at `asOf` 13, 14, 15, 16 and 17, labelled "Clinching", "R1", "Semis", "Final", "Champion".
  - **`PrototypeBar`:**
    - concept tabs
    - phase links
    - the label "2025 sample: no power rankings or media that year" when not live
- [ ] **Step 3: Build Concept A** per the spec:
  - a mirrored tree on desktop, horizontally scrolling and snapping rounds on mobile, with the `next` round outlined
  - played games show scores, with the loser struck through
  - the ladder underneath (six rungs × three weeks, arrows for up and down, "Last Place" at the bottom)
  - `HomeExtras` below
  - in clinching: the label "If the season ended today", and odds badges from `home.odds` (playoffs %, `status` clinched/eliminated)
  - in champion: a champion banner on top
- [ ] **Step 4:** `pnpm dev`, then open `/playoff-preview`, `/playoff-preview/a`, and `/playoff-preview/a?year=2025&asOf=13|14|15|16|17` at desktop width and at 390px (via the `run` skill or a browser). Expected:
  - no errors
  - Cali/Nick render with initials
  - the 2025 R2 page shows Whieldon–Robert and James–Max as next
  - `?asOf=abc` renders the live page
- [ ] **Step 5: Commit** `feat(playoff-preview): shared components, preview routes, concept A`.

### Task 7: Concepts B ("This Week's Matchups") and C ("Road to the Title")

**Files:** Create `app/playoff-preview/_concepts/b.tsx` and `c.tsx`, and add `app/_components/playoffs/lanes.tsx`. Modify the `CONCEPTS` map.

- [ ] **Step 1: Concept B.**
  - **Hero:** the `next` round's games as `MatchupCard`s, each with logos, seeds, record, PPG, `headToHead` season/all-time/last meeting, and `ranks` rank plus blurb when present. For the champion phase, use the final's cards with results.
  - **Below the hero:** `BracketStrip`, a "Meanwhile, at the bottom" card for the ladder's `next` games, then `HomeExtras`.
- [ ] **Step 2: Concept C.**
  - **`Lanes({ bracket, seeds })`:** one row per playoff team, with columns Seed, R1, Semis, Final, 🏆. Eliminated rows are greyed out with an "Out in Round N" stamp (from `outIn`).
  - **The bowl:** the ladder's `standing` as a ranked list with ↑/↓ and 🚽 on the bottom rung.
  - It's vertical-first, and lanes collapse to stacked cards below `sm`.
- [ ] **Step 3:** Run the same browser checks as Task 6 Step 4 for `/b` and `/c`. Expected: no errors, readable at 390px.
- [ ] **Step 4: Commit** `feat(playoff-preview): concepts B and C`.

### Task 8: Concepts D ("The Stakes") and E ("Playoff Central")

**Files:** Create `app/playoff-preview/_concepts/d.tsx` and `e.tsx`, and modify `CONCEPTS`.

- [ ] **Step 1: Concept D.**
  - **Hero:** a dark broadcast panel (`bg-black text-white` panel only; the site theme is unchanged), a big round banner ("SEMIFINALS · WEEK 16"), and the first storyline as the headline with the rest listed.
  - **Tale of the tape** for the headline matchup.
  - **Past-champions strip** from `champions`, and an eliminated row with "ELIMINATED · Round N" stamps.
  - **Final week:** 🏆 title game and 🚽 5v6 bowl game side by side.
  - **Below:** `BracketStrip` + `HomeExtras`.
  - **Clinching:** headline from odds ("{n} spots still open").
  - **Champion:** coronation (logo, path through `bracket`, final score).
- [ ] **Step 2: Concept E.**
  - `BracketStrip` on top, then `Tabs` (`components/ui/tabs.tsx`), one per `content` entry. The current phase's week is selected by default.
  - Each tab has a recap link, replay videos (reuse `app/_components/local_video.tsx` if it fits, otherwise `<video controls preload="none">`), and tweets rendered as simple cards (date, text, first image).
  - Empty tabs read "Coming after Week {W-1}".
  - When not live, show one line: "Content is only collected for the live season".
- [ ] **Step 3:** Browser-check `/d` and `/e`, live and 2025, at both widths. Expected: no errors. E live shows week 13 replays and the recap in the "Clinching week" tab.
- [ ] **Step 4: Commit** `feat(playoff-preview): concepts D and E`.

### Task 9: Concept F ("Week by Week") and full verification

**Files:** Create `app/playoff-preview/_concepts/f.tsx` and modify `CONCEPTS`.

- [ ] **Step 1: Concept F.** The lead block switches on `home.phase`:
  - `clinching`: odds hero, with teams grouped In / Fighting / Bowl-bound by `status` and `playoffs`.
  - `round 1`: B's matchup cards.
  - `round 2`: A's `BracketTree`.
  - `round 3`: D's 🏆/🚽 face-off pair.
  - `champion`: D's coronation.

  Reuse those pieces (extract them into `app/_components/playoffs/` if they're still inside concept files). Below the lead are `Ladder`, `BracketStrip` and `HomeExtras`, which stay the same in every phase.
- [ ] **Step 2:** Browser-check `/f` across all index links.
- [ ] **Step 3:** Run `pnpm test && pnpm lint && pnpm build`. Expected: all pass, and the build lists `/playoff-preview` and `/playoff-preview/[concept]`.
- [ ] **Step 4:** Walk every index link (6 concepts × 6 entries) at desktop width and at 390px. Expected:
  - no console errors and no horizontal page overflow (only intentional scroll areas)
  - no 2026 content on 2025 pages
  - the 2025 clinching replay shows odds
- [ ] **Step 5: Commit** `feat(playoff-preview): concept F`, then tell the user it's ready to review, with the `/playoff-preview` URL.
