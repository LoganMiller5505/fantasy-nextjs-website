import type { PlayoffHome } from "@/lib/playoffs"
import A from "./a"
import AD from "./ad"

// The prototypes still in the running after the first review
export type Concept = { key: string; name: string; blurb: string; Component: (props: { home: PlayoffHome }) => React.ReactNode }

export const CONCEPTS: Concept[] = [
  { key: "a", name: "The Bracket", blurb: "The bracket is the page, the toilet bowl under it", Component: A },
  { key: "ad", name: "The Bracket + Details", blurb: "The bracket with a tale of the tape on every matchup, then knockouts, toilet bowl and past champions", Component: AD },
]

export const conceptByKey = (key: string) => CONCEPTS.find((c) => c.key === key) ?? null
