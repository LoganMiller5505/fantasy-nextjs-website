import type { PlayoffHome } from "@/lib/playoffs"
import A from "./a"

// The prototypes, grouped by the goal each one tries out
export type Concept = { key: string; goal: string; name: string; Component: (props: { home: PlayoffHome }) => React.ReactNode }

export const CONCEPTS: Concept[] = [{ key: "a", goal: "Follow the bracket", name: "The Bracket", Component: A }]

export const conceptByKey = (key: string) => CONCEPTS.find((c) => c.key === key) ?? null
