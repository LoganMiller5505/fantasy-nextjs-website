'use client'

import { createContext, useContext, useState, useTransition } from "react"
import Image from "next/image"
import { MessageSquarePlus, Pencil, Trash2 } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import type { FollowUp } from "@/lib/andy-schefter"
import { addFollowUp, deleteReply, updateReply } from "./actions"

const MAX_REPLY = 280

// For posters: Andy adds a follow-up under his own tweet, in the poster's words (the AI never writes
// as Andy). One or two fans then answer it, which takes a few seconds; the dialog stays open till then.
export function FollowUpButton({ tweetId }: { tweetId: string }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [error, setError] = useState<string>()
  const [warning, setWarning] = useState<string>()
  const [pending, startTransition] = useTransition()

  function onOpenChange(next: boolean) {
    if (pending) return
    setOpen(next)
    if (!next) {
      setError(undefined)
      setWarning(undefined)
    }
  }

  function post(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(undefined)
    startTransition(async () => {
      const result = await addFollowUp(tweetId, text)
      if (result.error) return setError(result.error)
      setText("")
      if (result.warning) setWarning(result.warning)
      else setOpen(false)
    })
  }

  const tooLong = text.length > MAX_REPLY
  const canPost = !pending && !tooLong && text.trim().length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        aria-label="Add a follow-up"
        title="Add a follow-up under this tweet"
        className="flex shrink-0 items-center rounded-full p-1 text-muted-foreground transition-colors hover:bg-sky-500/10 hover:text-sky-500"
      >
        <MessageSquarePlus className="size-4" aria-hidden />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a follow-up</DialogTitle>
          <DialogDescription>
            A short addition or more context from Andy, posted under his tweet like a self-reply. One or two fans will answer it.
          </DialogDescription>
        </DialogHeader>
        {warning ? (
          <>
            <p role="status" className="text-sm text-muted-foreground">{warning}</p>
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)} className="rounded-full">Close</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={post} className="flex flex-col gap-3">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label="Follow-up text"
              placeholder="Add more context…"
              autoFocus
              disabled={pending}
              className="min-h-20 text-[15px]!"
            />
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter className="items-center">
              <span className={cn("mr-auto text-sm tabular-nums text-muted-foreground", tooLong && "text-destructive")}>
                {pending ? "Fans are replying…" : `${text.length}/${MAX_REPLY}`}
              </span>
              <Button type="submit" disabled={!canPost} className="rounded-full bg-sky-500 px-4 font-bold text-white hover:bg-sky-600">
                {pending && <Spinner />}
                Post
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

const EditContext = createContext<(() => void) | null>(null)

// Wraps one of Andy's follow-ups on the feed for posters: shows it, or a form for its text once its
// pencil (EditFollowUpButton) is clicked, like TweetEditor
export function FollowUpEditor({ followUp, avatar, children }: { followUp: FollowUp; avatar: string; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false)
  if (editing) return <EditForm followUp={followUp} avatar={avatar} onDone={() => setEditing(false)} />
  return <EditContext value={() => setEditing(true)}>{children}</EditContext>
}

export function EditFollowUpButton() {
  const startEdit = useContext(EditContext)
  if (!startEdit) return null
  return (
    <button
      type="button"
      aria-label="Edit follow-up"
      onClick={startEdit}
      className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-sky-500/10 hover:text-sky-500"
    >
      <Pencil className="size-4" aria-hidden />
    </button>
  )
}

// Deletes for good
export function DeleteFollowUpButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      aria-label="Delete follow-up"
      disabled={pending}
      onClick={() => startTransition(() => deleteReply(id))}
      className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
    >
      {pending ? <Spinner className="size-4" /> : <Trash2 className="size-4" aria-hidden />}
    </button>
  )
}

function EditForm({ followUp, avatar, onDone }: { followUp: FollowUp; avatar: string; onDone: () => void }) {
  const [text, setText] = useState(followUp.text)
  const [error, setError] = useState<string>()
  const [pending, startTransition] = useTransition()

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    startTransition(async () => {
      const result = await updateReply(followUp.id, text)
      if (result.ok) onDone()
      else setError(result.error)
    })
  }

  const tooLong = text.length > MAX_REPLY
  const canSave = !pending && !tooLong && text.trim().length > 0

  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={(e) => { if (e.key === "Escape" && !pending) onDone() }}
      className="flex gap-3 border-b bg-sky-500/5 px-4 py-3"
    >
      <Image src={avatar} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover" />

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Follow-up text"
          autoFocus
          className="min-h-16 text-[15px]!"
        />

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex items-center gap-2">
          <span className={cn("mr-auto text-sm tabular-nums text-muted-foreground", tooLong && "text-destructive")}>
            {text.length}/{MAX_REPLY}
          </span>
          <Button type="button" variant="ghost" onClick={onDone} disabled={pending} className="rounded-full">
            Cancel
          </Button>
          <Button type="submit" disabled={!canSave} className="rounded-full bg-sky-500 px-4 font-bold text-white hover:bg-sky-600">
            {pending && <Spinner />}
            Save
          </Button>
        </div>
      </div>
    </form>
  )
}
