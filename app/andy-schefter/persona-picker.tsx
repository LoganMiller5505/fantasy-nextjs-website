'use client'

import { createContext, useContext, useState, useTransition } from "react"
import { MessageCirclePlus } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { addFanReply } from "./actions"
import { AccountList, type PickerAccount } from "./account-list"

const Accounts = createContext<{ tweetId: string; accounts: PickerAccount[] } | null>(null)

// For posters, around a tweet's page: the tweet the pickers add replies to, and the accounts to pick from
export function AccountsProvider({ tweetId, accounts, children }: { tweetId: string; accounts: PickerAccount[]; children: React.ReactNode }) {
  return <Accounts value={{ tweetId, accounts }}>{children}</Accounts>
}

// "Add reply" on the tweet, or (with parentId) "Reply as…" on a reply: pick an account, and it
// writes one reply
export function PersonaPicker({ parentId = null }: { parentId?: string | null }) {
  const context = useContext(Accounts)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string>()
  const [pending, startTransition] = useTransition()
  if (!context) return null

  function choose(key: string) {
    setOpen(false)
    setError(undefined)
    startTransition(async () => {
      const result = await addFanReply(context!.tweetId, key, parentId)
      if (result.error) {
        setError(result.error)
        setOpen(true)
      }
    })
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={pending}
        aria-label={parentId ? "Reply as another account" : undefined}
        title={parentId ? "Reply as…" : undefined}
        className={parentId
          ? "shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-sky-500/10 hover:text-sky-500 disabled:opacity-50"
          : "flex items-center gap-1.5 rounded-full px-3 py-1 font-bold text-sky-500 transition-colors hover:bg-sky-500/10 disabled:opacity-50"}
      >
        {pending ? <Spinner className="size-4" /> : <MessageCirclePlus className="size-4" aria-hidden />}
        {!parentId && (pending ? "Writing…" : "Add reply")}
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-96 w-72 gap-1 overflow-y-auto p-1">
        {error && <p className="px-2 py-1.5 text-sm text-destructive">{error}</p>}
        <AccountList accounts={context.accounts} onChoose={choose} />
      </PopoverContent>
    </Popover>
  )
}
