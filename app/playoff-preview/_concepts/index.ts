import type { PlayoffHome } from "@/lib/playoffs"
import A from "./a"
import B from "./b"
import C from "./c"

// The prototypes, grouped by the goal each one tries out
export type Concept = { key: string; goal: string; name: string; Component: (props: { home: PlayoffHome }) => React.ReactNode }

export const CONCEPTS: Concept[] = [
  { key: "a", goal: "Follow the bracket", name: "The Bracket", Component: A },
  { key: "b", goal: "Follow the bracket", name: "This Week's Matchups", Component: B },
  { key: "c", goal: "Follow the bracket", name: "Road to the Title", Component: C },
]

export const conceptByKey = (key: string) => CONCEPTS.find((c) => c.key === key) ?? null
