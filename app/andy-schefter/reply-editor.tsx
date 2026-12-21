'use client'

import { createContext, useContext, useState, useTransition } from "react"
import { Pencil, RefreshCw, Trash2 } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import type { Author, Reply } from "@/lib/andy-schefter"
import { deleteReply, rewriteFanReply, toggleAuthorLike, updateReply } from "./actions"
import { LikedByAndy } from "./liked-by-andy"
import { AuthorAvatar } from "./tweet-card"
import { AddPollButton, PollEditor, pollReady } from "./poll-editor"
import { pollDraft, type PollDraft } from "@/lib/polls"

const MAX_REPLY = 280

type Controls = { startEdit: () => void; rewrite: () => void; rewriting: boolean }
const EditContext = createContext<Controls | null>(null)

// Wraps a fan reply for posters: shows the reply, or a form for its text once its pencil is clicked
// (like TweetEditor). While the model rewrites it, the reply is dimmed; an error shows under it.
export function ReplyEditor({ reply, avatar, children }: { reply: Reply; avatar: Author["avatar"]; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false)
  const [rewriting, startRewrite] = useTransition()
  const [error, setError] = useState<string>()

  const rewrite = () => {
    setError(undefined)
    startRewrite(async () => {
      const result = await rewriteFanReply(reply.id)
      if (result.error) setError(result.error)
    })
  }

  if (editing) return <EditForm reply={reply} avatar={avatar} onDone={() => setEditing(false)} />
  return (
    <EditContext value={{ startEdit: () => setEditing(true), rewrite, rewriting }}>
      <div aria-busy={rewriting} className={cn("transition-opacity", rewriting && "pointer-events-none opacity-50")}>{children}</div>
      {error && <p role="alert" className="border-b px-4 py-2 text-sm text-destructive">{error}</p>}
    </EditContext>
  )
}

// Writes the reply again, and the `under` replies below it
export function RewriteReplyButton({ under }: { under: number }) {
  const controls = useContext(EditContext)
  if (!controls) return null
  const label = under ? `Rewrite this reply and the ${under} under it` : "Rewrite this reply"
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={controls.rewriting}
      onClick={controls.rewrite}
      className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-sky-500/10 hover:text-sky-500 disabled:opacity-50"
    >
      {controls.rewriting ? <Spinner className="size-4" /> : <RefreshCw className="size-4" aria-hidden />}
    </button>
  )
}

export function EditReplyButton() {
  const startEdit = useContext(EditContext)?.startEdit
  if (!startEdit) return null
  return (
    <button
      type="button"
      aria-label="Edit reply"
      onClick={startEdit}
      className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-sky-500/10 hover:text-sky-500"
    >
      <Pencil className="size-4" aria-hidden />
    </button>
  )
}

// "Liked by Andy" on a fan reply, on or off
export function AuthorLikeButton({ id, liked }: { id: string; liked: boolean }) {
  const [pending, startTransition] = useTransition()
  const label = liked ? "Liked by Andy: unlike" : "Like as Andy"
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={liked}
      title={label}
      disabled={pending}
      onClick={() => startTransition(() => toggleAuthorLike(id))}
      className="ml-4 flex items-center rounded-full p-1 transition-colors hover:bg-pink-500/10 disabled:opacity-50"
    >
      {pending ? <Spinner className="size-4" /> : <LikedByAndy off={!liked} />}
    </button>
  )
}

// Deletes for good, with the replies to it: they can be written again with Regenerate
export function DeleteReplyButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      aria-label="Delete reply"
      disabled={pending}
      onClick={() => startTransition(() => deleteReply(id))}
      className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
    >
      {pending ? <Spinner className="size-4" /> : <Trash2 className="size-4" aria-hidden />}
    </button>
  )
}

function EditForm({ reply, avatar, onDone }: { reply: Reply; avatar: Author["avatar"]; onDone: () => void }) {
  const [text, setText] = useState(reply.text)
  const [poll, setPoll] = useState<PollDraft | null>(reply.poll ? pollDraft(reply.poll) : null)
  const [error, setError] = useState<string>()
  const [pending, startTransition] = useTransition()

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    startTransition(async () => {
      const result = await updateReply(reply.id, text, poll)
      if (result.ok) onDone()
      else setError(result.error)
    })
  }

  const tooLong = text.length > MAX_REPLY
  const canSave = !pending && !tooLong && pollReady(poll) && text.trim().length > 0

  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={(e) => { if (e.key === "Escape" && !pending) onDone() }}
      className="flex gap-3 border-b bg-sky-500/5 px-4 py-3"
    >
      <AuthorAvatar avatar={avatar} />

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Reply text"
          autoFocus
          className="min-h-16 text-[15px]!"
        />

        {poll && <PollEditor draft={poll} onChange={setPoll} disabled={pending} />}

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex items-center gap-2">
          {!poll && <AddPollButton onAdd={setPoll} disabled={pending} />}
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
