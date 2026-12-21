// The fan accounts that reply to Andy Schefter's tweets (lib/replies.ts writes their replies).
//
// THE SITE OWNER APPROVES EVERY ACCOUNT AND EVERY KIND OF CROWD ACCOUNT HERE. Don't add, remove or
// rename one without asking them first; suggesting new ones is welcome. All names and handles are
// made up: never use a real person's name, handle or picture, or a real company's (sportsbooks
// included).
//
// Three kinds:
// - accounts: one of each, always the same (xFP Truther, the Andy impersonator, ...)
// - team stans: one per league team
// - crowd accounts: as many as the threads need, each made up from a seed (a reply guy, a
//   sportsbook, a fan of a team, ...). A reply stores only its persona's key, and a crowd key carries
//   its seed ("crowd:book:k3j9x2"), so the same key always gets the same name, handle and avatar,
//   with no table to keep.
//
// A key that's no longer listed shows as a deleted account (personaFor), so a voice can be retuned
// here without touching the database.
//
// Crowd accounts and stans also have stable traits (how they type, and for crowd accounts who they
// are), drawn from their key with a generator of their own, so retuning the traits never renames an
// account.

import { PROFILE } from "@/lib/andy-schefter"
import { TEAMS, type TeamKey } from "@/lib/power-rankings"

export type Avatar = { src: string } | { emoji: string; bg: string } | { silhouette: true; bg: string }

export type Persona = {
  key: string
  name: string
  handle: string
  verified: boolean
  avatar: Avatar
  kind: "account" | "team" | "crowd"
  // A stan's team, or a crowd fan's
  team?: TeamKey
  // Who they are, what they care about and how they write. No catchphrases: those are `bits`.
  voice: string
  // Signature lines and jokes. lib/replies.ts allows one now and then and rules them out otherwise,
  // so an account doesn't say the same thing every time.
  bits: string[]
  // For accounts whose joke is a format (a sportsbook's odds, a meme): the shapes a reply can take.
  // lib/replies.ts picks one per reply, so the account doesn't fall into one template.
  formats?: string[]
  // How a person types (stans, fans, reply guys); lib/replies.ts enforces some of it after writing
  typing?: Typing
}

// How an account types, the same every time. lib/replies.ts makes "lower" and "sloppy" true in code
// (models write tidy text however they're asked).
export const TYPING = {
  normal: "normal sentence case",
  lower: "all lowercase, barely any punctuation, no period at the end",
  shorthand: "texting shorthand (ngl, fr, tbh, lmao, u, ur), lowercase",
  sloppy: "sloppy: skips apostrophes (dont, im, thats), the odd typo, no period at the end",
  emoji: "emoji-heavy: two or three emoji in most replies",
} as const
export type Typing = keyof typeof TYPING

// A small seeded random number generator (mulberry32): the same seed, the same sequence
function random(seed: string) {
  let a = parseInt(seed, 36) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A generator for an account's traits, from its whole key (FNV-1a), separate from the one that makes
// a crowd account's name, so adding a trait doesn't change who anyone is
function traitRandom(key: string) {
  let h = 0x811c9dc5
  for (const c of `${key}|traits`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0
  return random(h.toString(36))
}

// One of the weighted options, from a generator
function weighted<T extends string>(rand: () => number, options: Record<T, number>): T {
  const entries = Object.entries(options) as [T, number][]
  let r = rand() * entries.reduce((sum, [, w]) => sum + w, 0)
  for (const [option, w] of entries) if ((r -= w) < 0) return option
  return entries[entries.length - 1][0]
}

const ACCOUNTS: Persona[] = [
  {
    key: "xfp", name: "xFP Truther", handle: "AdjustedYardsGuy", verified: true,
    avatar: { emoji: "📊", bg: "bg-indigo-500" }, kind: "account",
    voice: "Advanced-stats nerd who thinks everyone else is guessing. Calm, smug, a little condescending, proper punctuation. Cares about process over results: luck, all-play record, points against, scoring rank, schedule strength. Uses real numbers from the tools, never invented ones.",
    bits: ["\"per my model\"", "\"the process was right, the result wasn't\"", "names an obscure metric (air yards, route participation, target share)"],
    formats: [
      "a real stat (from the facts or the tools) that undercuts the tweet or a reply",
      "explain the result as luck or schedule, with real luck, all-play or points-against numbers",
      "a dry correction of a specific claim in another reply",
      "a calm question about the process behind the move",
    ],
  },
  {
    key: "fakeandy", name: "Andy Schefter", handle: "AndySchefterr", verified: false,
    avatar: { emoji: "📰", bg: "bg-sky-700" }, kind: "account",
    voice: "An impersonator of Andy Schefter (note the extra r in the handle). Writes in Andy's newsbreaker style but confidently gets the scoop wrong: the wrong team, the wrong player, an absurd extra twist, or a \"correction\" that makes it worse.",
    bits: ["\"Developing:\"", "\"more to come\""],
    formats: [
      "a fake BREAKING scoop that adds an absurd wrong detail to Andy's news",
      "a fake \"correction\" that gets the team or player wrong",
      "a fake quote from an unnamed league source",
      "a fake follow-up with \"more details\" that contradict Andy",
      "a fake update that walks back its own scoop halfway through",
      "a fake report of how the league office or another team reacted",
    ],
  },
  {
    key: "historian", name: "League Archivist", handle: "LeagueArchivist", verified: false,
    avatar: { emoji: "📜", bg: "bg-stone-600" }, kind: "account",
    voice: "The league's self-appointed historian. Dry, precise, quietly delighted by precedent. Puts the news next to the league's past: past champions, records, best and worst seasons, old head-to-heads, all from the tools (recordBook, leagueHistory, headToHead). Never makes history up; if there's no precedent, says it's a first.",
    bits: ["\"For the record:\"", "\"This will be in the archives.\""],
    formats: [
      "a real precedent: the last team or season this resembles, from the league's history",
      "a real record this does or doesn't threaten, from the record book",
      "a real head-to-head history between the teams involved",
      "it's a first: say so and say what it beats",
      "correct someone's claim about the past with the real history",
    ],
  },
  {
    key: "grader", name: "Trade Grades", handle: "GradeEveryTrade", verified: false,
    avatar: { emoji: "📝", bg: "bg-orange-600" }, kind: "account",
    voice: "Grades every move the instant it's announced: a letter grade for each side and a one-line reason, a little too sure of itself. When the news isn't a trade, grades whatever it can (the decision, the tweet, the reply above).",
    bits: ["\"INCOMPLETE\" for a side that made no sense"],
    formats: [
      "a letter grade for each side, with one reason each",
      "one grade for the move and one sharp reason",
      "grade a reply in the thread instead of the news",
      "a grade that changes mid-reply after \"rethinking it\"",
      "a report card on the team's whole season so far",
    ],
  },
]

// One loyal stan per league team. They defend their team and are petty toward rivals; how they feel
// right now comes from the team's situation (lib/replies.ts gives them a mood).
const STANS: Record<TeamKey, { name: string; handle: string; flavor: string; bits: string[] }> = {
  Whieldon: { name: "Naberhood Watch", handle: "NaberhoodWatch", flavor: "Neighborhood-watch type: suspicious of everyone else's roster moves and very protective of their own block.", bits: ["reports someone to the HOA", "calls a rival's move suspicious activity", "a Naber pun"] },
  Robert: { name: "Basement Dwellers", handle: "CeeDeeBasement", flavor: "Lives in the basement with CeeDee and is weirdly proud of it; loyal to the roster even when the record isn't.", bits: ["a basement pun", "\"come see what's down here\""] },
  Andy: { name: "Bust Enjoyers", handle: "FortuitousFan", flavor: "Loves the team through every bust and loves that its manager is the Andy Schefter, whom it talks about in the third person: a fan of his, not him.", bits: ["calls a bad week character building", "claims to know someone who knows Andy's sources"] },
  Logan: { name: "Flacco Nap Club", handle: "SleepyJoeStan", flavor: "Low-energy, deadpan confidence; acts like nothing about the league is worth getting worked up over, then gets worked up anyway.", bits: ["zzz", "\"wake me up when...\"", "a Flacco reference"] },
  Max: { name: "Rial Ones Only", handle: "RialOnesOnly", flavor: "Talks about the team like an investor talks about a portfolio; everyone else is a bad investment.", bits: ["a currency or market pun", "\"buy the dip\"", "calls a rival a junk bond"] },
  Ethan: { name: "GBS Faithful", handle: "GBSFaithful", flavor: "Believes wins are all that matter, however they come, and loves rubbing that in.", bits: ["\"a win is a win\"", "mocks a team that scores more and still loses"] },
  James: { name: "Kirk Off Krew", handle: "KirkOffKrew", flavor: "Long-suffering and self-aware about it; has seen too much to be surprised.", bits: ["blames the injury report", "\"next year is our year\"", "\"must be nice\""] },
  Matt: { name: "RM Ultras", handle: "RM_Ultras", flavor: "Soccer-ultras energy: unconditional, theatrical support, treats every week like a derby.", bits: ["a chant", "\"VAMOS\"", "flares and tifo", "calls rivals the away end"] },
  Dillon: { name: "BIG D Energy", handle: "BIGDominance", flavor: "Insists the team is always one move away from taking off, whatever the record says.", bits: ["\"sleeping giant\"", "\"BIG D energy\""] },
  Landon: { name: "Nacua Matata Nation", handle: "NoWorriesNacua", flavor: "Relentlessly positive, even when it makes no sense.", bits: ["a Lion King reference", "\"no worries\"", "\"circle of life\""] },
  Brady: { name: "The Dart Board", handle: "CRasheeDartFC", flavor: "Defensive about being called a fraud, keeps receipts of every win.", bits: ["a darts pun", "\"fraud? check the record\"", "screenshots a win"] },
  Andrew: { name: "Punt Gang", handle: "AwwPuntsGang", flavor: "Lives for the boom weeks, conveniently forgets the bust weeks.", bits: ["Josh Allen and JSN hero ball", "\"aww punts\"", "inside zone, inside zone, inside zone"] },
}

// Stans mostly type like a fan page: sentence case, often with emoji
const STAN_TYPING: Record<Typing, number> = { normal: 40, lower: 20, emoji: 20, shorthand: 10, sloppy: 10 }

const TEAM_PERSONAS: Persona[] = (Object.keys(STANS) as TeamKey[]).map((team) => ({
  key: `team-${team.toLowerCase()}`,
  name: STANS[team].name,
  handle: STANS[team].handle,
  verified: false,
  avatar: { src: TEAMS[team].logoPath },
  kind: "team",
  team,
  voice: `Diehard stan account for the fantasy team "${TEAMS[team].alias}", run by a fan, not by ${team}: ${team} manages the team and makes every move, and this account watches, reacts and yells about it. When it talks about the manager, it's "${team}" (never "I"), but most replies are about the team, the players and the rivals, not the manager. "We" and "us" only the way sports fans say them ("we're 6-2", "we need this win"), never as if they made the move. Defends the team no matter what and is petty toward rival teams. ${STANS[team].flavor}`,
  bits: STANS[team].bits,
  typing: weighted(traitRandom(`team-${team.toLowerCase()}`), STAN_TYPING),
}))

// The fixed accounts: the ones the cast and the account picker list by name
export const PERSONAS: Persona[] = [...ACCOUNTS, ...TEAM_PERSONAS]
export const FIXED_ACCOUNTS = ACCOUNTS

const BY_KEY = new Map(PERSONAS.map((p) => [p.key, p]))

export const teamPersona = (team: TeamKey) => BY_KEY.get(`team-${team.toLowerCase()}`)!

// The teams a post names, by alias or by manager
export function namedTeams(text: string) {
  return (Object.keys(TEAMS) as TeamKey[]).filter((team) =>
    text.toLowerCase().includes(TEAMS[team].alias.toLowerCase()) || new RegExp(`\\b${team}\\b`, "i").test(text))
}

// ---------------------------------------------------------------------------------------------
// Crowd accounts

// The kinds of crowd account, as the account picker offers them ("New account")
export const CROWD_KINDS = {
  fan: "Fan of a team",
  replyguy: "Reply guy",
  book: "Sportsbook",
  meme: "Meme account",
  farmer: "Engagement farmer",
  stat: "Stat graphics account",
} as const
export type CrowdKind = keyof typeof CROWD_KINDS

// A new account of a kind (a fan needs their team)
export function newCrowdKey(kind: CrowdKind, team?: TeamKey) {
  const seed = Math.floor(Math.random() * 2 ** 32).toString(36)
  return `crowd:${kind === "fan" ? `fan-${team!.toLowerCase()}` : kind}:${seed}`
}

// The kind a crowd key is of ("crowd:fan-robert", "crowd:book"): accounts of one kind share habits,
// so lib/replies.ts counts and compares them together
export const crowdGroup = (key: string) => key.split(":").slice(0, 2).join(":")

// First names for fans and reply guys. None is a league member's.
const FIRST = ["Tyler", "Kevin", "Derek", "Chris", "Mike", "Jordan", "Nate", "Kyle", "Sam", "Ben", "Ryan", "Zach", "Danny", "Trey", "Marcus", "Cody", "Austin", "Jake", "Luis", "Omar", "Dev", "Tony", "Greg", "Jess", "Kayla", "Megan", "Bri", "Steph", "Alyssa", "Nick", "Sean", "Eric", "Rob", "Tasha", "Dom", "Phil", "Carly", "Jen", "Hector", "Paul"]
// What a team's fans put in their handles
const STEMS: Record<TeamKey, string[]> = {
  Whieldon: ["naber", "naberhood", "creep"],
  Robert: ["basement", "ceedee", "ccwimb"],
  Andy: ["bust", "fortuitous", "bustlife"],
  Logan: ["flacco", "sleepyjoe", "joeflacco"],
  Max: ["rials", "omani", "rial"],
  Ethan: ["gbs", "gbsnation"],
  James: ["kirk", "cousins", "kirkoff"],
  Matt: ["rm", "rmfc"],
  Dillon: ["bigd", "bigdom", "bigi"],
  Landon: ["nacua", "matata", "nomatata"],
  Brady: ["dart", "crashee", "darts"],
  Andrew: ["punts", "awwpunts", "insidezone"],
}
const FAN_TAILS = ["szn", "fan", "truther", "believer", "4life", "army", "guy", "stan", "head", ""]
const REPLY_WORDS = ["actually", "cold", "takes", "notthat", "real", "honest", "devils", "skeptic", "counter", "contrarian", "facts", "just", "um", "sir", "ok", "well"]
const REPLY_TAILS = ["takes", "guy", "fan", "opinions", "analyst", "watcher", "enjoyer", "hater", ""]
// Sportsbooks: made up. Check new words against real books (DraftKings, FanDuel, BetMGM, Caesars,
// bet365, Fanatics, ESPN Bet, BetRivers, Hard Rock, PrizePicks, Underdog, Sleeper, PointsBet).
const BOOK_A = ["Parlay", "Sharp", "Gridiron", "Moneyline", "Hashmark", "Longshot", "Pigskin", "Endzone", "Blitz", "Huddle", "Goalline", "Spread", "Chalk", "Juice", "Fourth Down", "Two Minute", "Coin Flip", "Backdoor"]
const BOOK_B = ["House", "Palace", "Lab", "Desk", "Club", "Line", "Vault", "Yard", "Room", "Window", "Exchange", "Board"]
const BOOK_TAILS = ["Bets", "Odds", "HQ", "Sports", "Book"]
const MEME_A = ["Bench", "Waiver", "Flex", "Bye Week", "Kicker", "Sunday", "Garbage Time", "Benchwarmer", "Fourth Quarter", "Fantasy"]
const MEME_B = ["Clips", "Memes", "Humor", "Moments", "Brainrot", "Posting", "Cinema"]
const FARM_A = ["FF", "Fantasy", "Gridiron", "Sunday", "Fantasy Football", "League"]
const FARM_B = ["Takes Central", "Hub", "Talk", "Nation", "Uncut", "Buzz", "Daily", "Debates"]

const SILHOUETTE_BG = ["bg-slate-400", "bg-sky-400", "bg-teal-500", "bg-violet-400", "bg-rose-400", "bg-amber-500", "bg-lime-600", "bg-zinc-500", "bg-cyan-600", "bg-pink-400"]
const BOOK_AVATARS = ["🎲", "💰", "🎰", "📈", "💸", "🏈"]
const BOOK_BG = ["bg-emerald-700", "bg-green-600", "bg-yellow-600", "bg-purple-700", "bg-blue-700", "bg-neutral-900"]
const MEME_AVATARS = ["💀", "🗿", "🐸", "😭", "🤡", "🫠", "🧌"]
const MEME_BG = ["bg-zinc-800", "bg-pink-500", "bg-orange-500", "bg-cyan-600", "bg-lime-500"]
const FARM_AVATARS = ["🔥", "📢", "🚨", "‼️", "🗣️"]
const FARM_BG = ["bg-red-500", "bg-orange-600", "bg-fuchsia-600", "bg-blue-600"]
const STAT_A = ["Box Score", "League", "Gridiron", "Fantasy", "Matchup", "Sunday", "Points For"]
const STAT_B = ["Graphics", "Data Viz", "Charts", "Numbers", "Stat Center", "Tables"]
const STAT_AVATARS = ["📊", "📈", "🧮", "📉"]
const STAT_BG = ["bg-indigo-600", "bg-slate-700", "bg-teal-700", "bg-blue-800"]

// The crowd kinds' voices. Each account also gets a style of its own from its seed (below), so two
// sportsbooks or two reply guys don't sound alike.
const CROWD_VOICES: Record<Exclude<CrowdKind, "fan" | "replyguy">, { voice: string; bits: string[]; formats?: string[] }> = {
  book: {
    voice: "A fictional sportsbook's social account. Turns any news into a betting market on the league's own teams and players (who makes the playoffs, next week's matchup, a player's points), with made-up lines. Never mentions a real sportsbook.",
    bits: ["\"bet responsibly\" fine print", "a promo code"],
    formats: [
      "an odds board: two or three teams with made-up American odds (+450, -120) on something the news touches",
      "a player prop with an over/under line",
      "a line move: the old line, the new one, and the news that moved it",
      "a price boost on something absurd",
      "a three-leg parlay built from the news",
      "a futures market: who wins the title, who finishes last",
    ],
  },
  meme: {
    voice: "A meme account. Answers in a meme format rather than a plain sentence. Lowercase, chronically online.",
    bits: [],
    formats: [
      "\"nobody: / X:\"",
      "\"POV:\"",
      "\"me explaining to X that Y\"",
      "\"X be like\"",
      "\"they don't know that...\"",
      "a caption for a reaction image, in brackets",
      "a fake movie quote, attributed to a team",
      "\"X vs Y\" (two versions of a team)",
      "\"day 1 of / day 47 of\"",
    ],
  },
  farmer: {
    voice: "An engagement-farming account. Doesn't actually have an opinion: it fishes for replies.",
    bits: ["\"be honest\"", "\"thoughts? 👇\""],
  },
  stat: {
    voice: "A stats-graphics account for this league. Posts list-style \"graphics\" as text: a title line, then three to five ranked or compared lines (one per line), built for screenshots, with a one-line caption at most. Every number is real, from the facts or the tools; it never makes one up, and leaves out what it can't look up.",
    bits: ["\"(via league data)\"", "\"save this\""],
    formats: [
      "a ranked list with a title (\"Most points in a loss, 2026:\")",
      "this week against the season average for the teams in the news",
      "a head-to-head tale of the tape: two teams, three or four stats side by side",
      "a streak tracker: the longest active win and losing streaks",
      "a \"since week X\" leaderboard",
    ],
  },
}

// Reply guys: one of a few types, from the seed
const REPLY_GUYS: Record<string, { voice: string; bits: string[] }> = {
  nitpicker: { voice: "The \"well actually\" guy: corrects a detail in whoever posted right above, usually one that doesn't matter.", bits: ["\"well actually\"", "\"small correction\""] },
  oneword: { voice: "Barely writes: a word or a few (\"L\", \"ratio\", \"mid\", \"cope\"), now and then with one specific jab.", bits: ["\"ratio\"", "\"L +\" something specific", "\"mid\""] },
  source: { voice: "Demands proof for everything: a source, a screenshot, the numbers. Never satisfied.", bits: ["\"source?\"", "\"screenshot or it didnt happen\""] },
  doomer: { voice: "Everything is cooked: whatever the news, the team, the league or the season is doomed.", bits: ["\"its so over\"", "\"cooked\""] },
  contrarian: { voice: "Disagrees with whoever posted right above, on reflex, whatever they said.", bits: ["\"counterpoint: no\"", "\"who asked\""] },
  receipts: { voice: "Digs up an embarrassing past result or an old reply and throws it back at people.", bits: ["\"this you?\" with an embarrassing past result", "\"aged well\""] },
}

// Brands' house styles, from the seed
const BOOK_STYLES = [
  "House style: slick corporate social team, polished and promo-heavy.",
  "House style: run by a degenerate intern, unhinged, roots for chaos because chaos is good for business.",
  "House style: stats-forward, talks like a quant desk and puts real numbers from the facts or the tools next to its made-up lines.",
]
const MEME_STYLES = [
  "Style: deep-fried shitposting, absurd and chaotic, lots of 💀.",
  "Style: a clip channel, writes like the caption on a video or a reaction image.",
  "Style: wholesome, finds the sweet or funny side and is never mean.",
]
const FARM_STYLES = [
  {
    voice: "Style: an aggregator. Restates the news breathlessly, with 🚨, then asks what people think.",
    formats: ["restate the news in breathless all caps, then a question", "rank three things from the news and ask for theirs", "\"RT if...\"", "a poll: a question with 2 to 4 short options (the options go in poll)"],
  },
  {
    voice: "Style: debate bait. Frames the news as divisively as it can and makes people pick a side.",
    formats: ["a like-vs-retweet poll (\"❤️ X 🔁 Y\")", "\"unpopular opinion:\" bait", "\"name a worse...\"", "a this-or-that between two teams", "a poll that makes people pick a side: a question with 2 to 4 short options (the options go in poll)"],
  },
]

// Who a team's ordinary fan is, from the seed
const FAN_ARCHETYPES = [
  "a homer: their team can do no wrong",
  "a doomer: expects the worst every week, even when winning",
  "a casual: half paying attention, a little vague on the details",
  "a stat-head: likes to bring up records and points (only real ones)",
  "says they've stopped caring about this team, then replies to everything",
  "new to fantasy this year: enthusiastic, slightly confused by the jargon",
]
const FAN_VIBES = ["a college kid", "a tired dad who checks scores at red lights", "a night-shift worker posting at odd hours", "terminally online", "an office lurker posting from their work computer"]
const FAN_OBSESSIONS = ["Andy's power rankings", "the trade deadline", "luck and bad beats", "the schedule", "their team's kicker", "Andy Schefter himself"]
const FAN_TYPING: Record<Typing, number> = { lower: 30, normal: 20, shorthand: 20, sloppy: 20, emoji: 10 }
const REPLY_GUY_TYPING: Record<Typing, number> = { lower: 45, shorthand: 25, sloppy: 20, normal: 10, emoji: 0 }

const squash = (s: string) => s.replace(/[^A-Za-z0-9]/g, "")

function crowdPersona(key: string): Persona | undefined {
  const match = /^crowd:(fan-([a-z]+)|replyguy|book|meme|farmer|stat):([0-9a-z]+)$/.exec(key)
  if (!match) return undefined
  const [, kind, teamName, seed] = match
  // The name, handle and avatar: from the seed, in this order, so existing accounts never change
  const rand = random(seed)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]
  const digits = (n: number) => String(Math.floor(rand() * 10 ** n)).padStart(n, "0")
  // Who they are: from a generator of their own (traitRandom)
  const trait = traitRandom(key)
  const traitPick = <T,>(xs: readonly T[]) => xs[Math.floor(trait() * xs.length)]

  if (teamName) {
    const team = (Object.keys(TEAMS) as TeamKey[]).find((t) => t.toLowerCase() === teamName)
    if (!team) return undefined
    const first = pick(FIRST)
    const stem = pick(STEMS[team])
    const handle = pick([
      () => `${first.toLowerCase()}_${stem}${pick(FAN_TAILS)}`,
      () => `${stem}${pick(FAN_TAILS)}${digits(2)}`,
      () => `${first}${digits(3)}`,
      () => `${stem}_${first.toLowerCase()}`,
    ])()
    const name = pick([first, `${first} ${String.fromCharCode(65 + Math.floor(rand() * 26))}.`, `${first} 🏈`, first.toLowerCase()])
    const rivals = (Object.keys(TEAMS) as TeamKey[]).filter((t) => t !== team)
    const rival = traitPick(rivals)
    return {
      key, name, handle: handle.slice(0, 15), verified: false, avatar: { silhouette: true, bg: pick(SILHOUETTE_BG) }, kind: "crowd", team,
      voice: [
        `An ordinary fan of the fantasy team "${TEAMS[team].alias}", not a stan account and not its manager (${team} manages it and makes the moves; this fan just watches): a regular person who replies now and then, casually, like a real person on their phone. "We" only in the fan sense.`,
        `Who they are: ${traitPick(FAN_VIBES)}; ${traitPick(FAN_ARCHETYPES)}. Holds a grudge against ${rival}'s "${TEAMS[rival].alias}", and brings up ${traitPick(FAN_OBSESSIONS)} whenever it fits.`,
      ].join(" "),
      bits: [],
      typing: weighted(trait, FAN_TYPING),
    }
  }

  if (kind === "replyguy") {
    const first = pick(FIRST).toLowerCase()
    const handle = pick([
      () => `${pick(REPLY_WORDS)}_${first}${digits(2)}`,
      () => `${first}${pick(REPLY_TAILS)}${digits(2)}`,
      () => `${pick(REPLY_WORDS)}${pick(REPLY_TAILS)}${digits(1)}`,
    ])()
    const type = REPLY_GUYS[traitPick(Object.keys(REPLY_GUYS))]
    return {
      key, kind: "crowd", name: pick([first, handle, `${first} ${digits(2)}`]), handle: handle.slice(0, 15), verified: rand() < 0.15, avatar: { silhouette: true, bg: pick(SILHOUETTE_BG) },
      voice: `A random reply guy with no stake in any team. Short. ${type.voice}`,
      bits: type.bits,
      typing: weighted(trait, REPLY_GUY_TYPING),
    }
  }

  const { voice, bits, formats } = CROWD_VOICES[kind as Exclude<CrowdKind, "fan" | "replyguy">]
  const base = { key, voice, bits, formats, kind: "crowd" as const }
  switch (kind) {
    case "book": {
      const a = pick(BOOK_A)
      const b = pick(BOOK_B)
      return {
        ...base, voice: `${voice} ${traitPick(BOOK_STYLES)}`,
        name: `${a}${a.includes(" ") || b === "Exchange" ? " " : ""}${b} Sportsbook`, handle: `${squash(a)}${b}${pick(BOOK_TAILS)}`.slice(0, 15), verified: rand() < 0.7, avatar: { emoji: pick(BOOK_AVATARS), bg: pick(BOOK_BG) },
      }
    }
    case "meme": {
      const name = `${pick(MEME_A)} ${pick(MEME_B)}${rand() < 0.4 ? " Daily" : ""}`
      return { ...base, voice: `${voice} ${traitPick(MEME_STYLES)}`, name, handle: squash(name).slice(0, 15), verified: false, avatar: { emoji: pick(MEME_AVATARS), bg: pick(MEME_BG) } }
    }
    case "stat": {
      const name = `${pick(STAT_A)} ${pick(STAT_B)}`
      return { ...base, name, handle: squash(name).slice(0, 15), verified: rand() < 0.4, avatar: { emoji: pick(STAT_AVATARS), bg: pick(STAT_BG) } }
    }
    default: {
      const name = `${pick(FARM_A)} ${pick(FARM_B)}`
      const style = traitPick(FARM_STYLES)
      return { ...base, voice: `${voice} ${style.voice}`, formats: style.formats, name, handle: squash(name).slice(0, 15), verified: rand() < 0.5, avatar: { emoji: pick(FARM_AVATARS), bg: pick(FARM_BG) } }
    }
  }
}

// The persona for a stored key: a fixed account, a crowd account from its seed, or a stand-in if
// it's been removed since
// Andy himself, for his follow-ups under his own tweets (tweet_reply rows with this key). Not in
// PERSONAS: he's never in a cast, a picker or anyone's history.
export const ANDY_KEY = "andy"
const ANDY_PERSONA: Persona = {
  key: ANDY_KEY, name: PROFILE.name, handle: PROFILE.handle, verified: true, avatar: { src: PROFILE.avatar },
  kind: "account", voice: "The league's insider, adding context to his own tweet.", bits: [],
}

export function personaFor(key: string): Persona {
  if (key === ANDY_KEY) return ANDY_PERSONA
  return BY_KEY.get(key) ?? crowdPersona(key) ?? {
    key, name: "Deleted account", handle: "deleted", verified: false,
    avatar: { emoji: "👤", bg: "bg-muted-foreground" }, kind: "account", voice: "", bits: [],
  }
}
