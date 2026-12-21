'use client'

import type { Persona } from "@/lib/personas"
import { AuthorAvatar } from "./tweet-card"

// What the choosers and pickers show of an account: no voice, which stays on the server. A "crowd"
// entry is a kind of account (key "new:<kind>"): choosing it makes up a new account of that kind.
export type PickerAccount = Pick<Persona, "key" | "name" | "handle" | "verified" | "avatar" | "kind">

// The accounts to choose from, grouped: the fixed accounts, the team stans, and the kinds of new
// crowd account. Used by the account chooser for the post Andy replies to (account-chooser.tsx) and
// by the fan-reply picker (persona-picker.tsx).
export function AccountList({ accounts, onChoose }: { accounts: PickerAccount[]; onChoose: (key: string) => void }) {
  const groups = [
    { label: "Accounts", accounts: accounts.filter((a) => a.kind === "account") },
    { label: "Team stans", accounts: accounts.filter((a) => a.kind === "team") },
    { label: "New account", accounts: accounts.filter((a) => a.kind === "crowd") },
  ]
  return groups.map((group) => (
    <div key={group.label} className="flex flex-col">
      <p className="px-2 pt-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.label}</p>
      {group.accounts.map((account) => (
        <button
          key={account.key}
          type="button"
          onClick={() => onChoose(account.key)}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted"
        >
          <AuthorAvatar avatar={account.avatar} className="size-8 text-base" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-bold">{account.name}</span>
            <span className="truncate text-xs text-muted-foreground">{account.key.startsWith("new:") ? "A made-up account" : `@${account.handle}`}</span>
          </span>
        </button>
      ))}
    </div>
  ))
}
