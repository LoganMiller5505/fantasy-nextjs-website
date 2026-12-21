import "server-only"
import { CROWD_KINDS, PERSONAS, type Persona } from "@/lib/personas"
import type { PickerAccount } from "./account-list"

// What the account pickers and choosers show: no voices, which stay on the server. Then the kinds of
// crowd account, each of which makes up a new account.
const CROWD_AVATARS: Record<keyof typeof CROWD_KINDS, Persona["avatar"]> = {
  fan: { silhouette: true, bg: "bg-sky-400" },
  replyguy: { silhouette: true, bg: "bg-slate-400" },
  book: { emoji: "🎲", bg: "bg-emerald-700" },
  meme: { emoji: "💀", bg: "bg-zinc-800" },
  farmer: { emoji: "🔥", bg: "bg-red-500" },
  stat: { emoji: "📊", bg: "bg-indigo-600" },
}

export const pickerAccount = ({ key, name, handle, verified, avatar, kind }: Persona): PickerAccount => ({ key, name, handle, verified, avatar, kind })

export const ACCOUNTS: PickerAccount[] = [
  ...PERSONAS.map(pickerAccount),
  ...(Object.keys(CROWD_KINDS) as (keyof typeof CROWD_KINDS)[]).map((kind) => ({
    key: `new:${kind}`, name: CROWD_KINDS[kind], handle: "", verified: false, avatar: CROWD_AVATARS[kind], kind: "crowd" as const,
  })),
]
