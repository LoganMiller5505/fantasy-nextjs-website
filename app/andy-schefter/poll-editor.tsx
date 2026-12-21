'use client'

import { ChartBar, Plus, X } from "lucide-react"
import { cn } from "cn"
import { Input } from "@/components/ui/input"
import { MAX_POLL_OPTIONS, MIN_POLL_OPTIONS, POLL_OPTION, emptyPoll, leftover, type PollDraft } from "@/lib/polls"

// The poll on a tweet or reply being written: its options, each one's share of the votes and the
// vote count. Shares left blank split what the others leave; blank votes are made up.
export function PollEditor({ draft, onChange, disabled }: { draft: PollDraft; onChange: (draft: PollDraft | null) => void; disabled?: boolean }) {
  const split = leftover(draft)
  const set = (i: number, key: "options" | "shares", value: string) =>
    onChange({ ...draft, [key]: draft[key].map((v, j) => (j === i ? value : v)) })
  const removeOption = (i: number) =>
    onChange({ ...draft, options: draft.options.filter((_, j) => j !== i), shares: draft.shares.filter((_, j) => j !== i) })
  const addOption = () => onChange({ ...draft, options: [...draft.options, ""], shares: [...draft.shares, ""] })

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2 rounded-xl border p-3">
      <legend className="sr-only">Poll</legend>
      {draft.options.map((option, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Input
              value={option}
              onChange={(e) => set(i, "options", e.target.value)}
              placeholder={`Choice ${i + 1}`}
              aria-label={`Choice ${i + 1}`}
              className={cn("pr-12", option.length > POLL_OPTION && "border-destructive")}
            />
            <span className={cn("pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs tabular-nums text-muted-foreground", option.length > POLL_OPTION && "text-destructive")}>
              {option.length}/{POLL_OPTION}
            </span>
          </div>
          <div className="relative w-20 shrink-0">
            <Input
              value={draft.shares[i] ?? ""}
              onChange={(e) => set(i, "shares", e.target.value.replace(/[^\d]/g, ""))}
              inputMode="numeric"
              placeholder="auto"
              aria-label={`Share for choice ${i + 1}, percent`}
              className="pr-6 text-right tabular-nums"
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
          </div>
          <button
            type="button"
            aria-label={`Remove choice ${i + 1}`}
            disabled={draft.options.length <= MIN_POLL_OPTIONS}
            onClick={() => removeOption(i)}
            className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:invisible"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        {draft.options.length < MAX_POLL_OPTIONS && (
          <button type="button" onClick={addOption} className="-ml-1 flex items-center gap-1 rounded-full px-1 font-bold text-sky-500 hover:bg-sky-500/10">
            <Plus className="size-4" aria-hidden /> Add a choice
          </button>
        )}
        <label className="flex items-center gap-1.5 text-muted-foreground">
          <Input
            value={draft.votes}
            onChange={(e) => onChange({ ...draft, votes: e.target.value.replace(/[^\d,]/g, "") })}
            inputMode="numeric"
            placeholder="auto"
            aria-label="Votes"
            className="h-7 w-24 text-right tabular-nums"
          />
          votes
        </label>
        <button type="button" onClick={() => onChange(null)} className="ml-auto rounded-full px-1 font-bold text-destructive hover:bg-destructive/10">
          Remove poll
        </button>
      </div>

      <p className={cn("text-xs text-muted-foreground", "error" in split && "text-destructive")}>
        {"error" in split
          ? split.error
          : split.blanks
            ? `Blank shares split the ${split.left}% left at random; blank votes are made up.`
            : "Blank votes are made up."}
      </p>
    </fieldset>
  )
}

export function AddPollButton({ onAdd, disabled, title }: { onAdd: (draft: PollDraft) => void; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button"
      aria-label="Add a poll"
      title={title ?? "Add a poll"}
      disabled={disabled}
      onClick={() => onAdd(emptyPoll())}
      className="rounded-full p-1.5 text-sky-500 transition-colors hover:bg-sky-500/10 disabled:opacity-40"
    >
      <ChartBar className="size-5" aria-hidden />
    </button>
  )
}

// Whether a draft is ready to save (the server checks again)
export function pollReady(draft: PollDraft | null) {
  if (!draft) return true
  return !("error" in leftover(draft)) && draft.options.every((o) => o.trim() && o.length <= POLL_OPTION)
}
