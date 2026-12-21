'use client'

import { useState } from "react"
import { ChevronDown, UserRound } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { AccountList, type PickerAccount } from "./account-list"
import { AuthorAvatar } from "./tweet-card"

// For a reply of Andy's: which account's post he's answering. Shows the account chosen (a new crowd
// account shows as its kind until it's drafted or posted), and lists the accounts to choose from.
// Sends the choice as the form field "parentAccount".
export function AccountChooser({ accounts, value, onChange, disabled }: {
  accounts: PickerAccount[]
  value: PickerAccount | null
  onChange: (account: PickerAccount) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <input type="hidden" name="parentAccount" value={value?.key ?? ""} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          disabled={disabled}
          className="flex max-w-full items-center gap-1 self-start rounded-full py-0.5 pr-1 text-left text-[15px] transition-colors hover:bg-muted disabled:opacity-50"
        >
          {value ? (
            <span className="flex min-w-0 items-center gap-1">
              <span className="truncate font-bold">{value.name}</span>
              <span className="truncate text-muted-foreground">{value.key.startsWith("new:") ? "(a new account)" : `@${value.handle}`}</span>
            </span>
          ) : (
            <span className="font-bold text-sky-500">Choose who Andy replies to</span>
          )}
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="start" className="max-h-96 w-72 gap-1 overflow-y-auto p-1">
          <AccountList
            accounts={accounts}
            onChoose={(key) => {
              const account = accounts.find((a) => a.key === key)
              if (account) onChange(account)
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
    </>
  )
}

// The chosen account's picture, or an empty silhouette before one is chosen
export function ChosenAvatar({ account }: { account: PickerAccount | null }) {
  if (account) return <AuthorAvatar avatar={account.avatar} />
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-dashed text-muted-foreground">
      <UserRound className="size-5" />
    </span>
  )
}
