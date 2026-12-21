'use client'

import { createContext, startTransition, useActionState, useContext, useState } from "react"
import Image from "next/image"
import { Pencil } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import type { Tweet } from "@/lib/andy-schefter"
import { updateTweet, type PostState } from "./actions"
import { AccountChooser, ChosenAvatar } from "./account-chooser"
import type { PickerAccount } from "./account-list"
import { TweetFields } from "./tweet-fields"
import { AddImagesButton, ImageThumbs, appendImages, useImagePicker } from "./image-picker"
import { AddPollButton, PollEditor, pollReady } from "./poll-editor"
import { pollDraft, type PollDraft } from "@/lib/polls"

const MAX_TEXT = 1000

const EditContext = createContext<(() => void) | null>(null)

// For one of Andy's replies: the accounts to choose from, and the one whose post it answers
type ReplyEditing = { accounts: PickerAccount[]; account: PickerAccount }

// Wraps a tweet for posters: shows the tweet, or an inline form for its text, date and counts once
// its pencil (EditTweetButton) is clicked. For a reply (`reply`), the form also edits the post it
// answers: whose it is, its text and its date.
export function TweetEditor({ tweet, avatar, reply, children }: { tweet: Tweet; avatar: string; reply?: ReplyEditing; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false)

  if (!editing) return <EditContext value={() => setEditing(true)}>{children}</EditContext>
  return <EditForm tweet={tweet} avatar={avatar} reply={tweet.parent ? reply : undefined} onDone={() => setEditing(false)} />
}

export function EditTweetButton() {
  const startEdit = useContext(EditContext)
  if (!startEdit) return null
  return (
    <button
      type="button"
      aria-label="Edit tweet"
      onClick={startEdit}
      className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-sky-500/10 hover:text-sky-500"
    >
      <Pencil className="size-4" aria-hidden />
    </button>
  )
}

// Mounted fresh each time editing starts, so it always opens with the tweet's current values
function EditForm({ tweet, avatar, reply, onDone }: { tweet: Tweet; avatar: string; reply?: ReplyEditing; onDone: () => void }) {
  const [text, setText] = useState(tweet.text)
  const [account, setAccount] = useState<PickerAccount | null>(reply?.account ?? null)
  const [parentText, setParentText] = useState(tweet.parent?.text ?? "")
  const images = useImagePicker(tweet.images)
  const [poll, setPoll] = useState<PollDraft | null>(tweet.poll ? pollDraft(tweet.poll) : null)
  const [state, save, pending] = useActionState(async (prev: PostState, formData: FormData) => {
    const result = await updateTweet(prev, formData)
    if (result.ok) onDone()
    return result
  }, {})

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    formData.set("editImages", "1")
    appendImages(formData, images.picked)
    formData.set("editPoll", "1")
    if (poll) formData.set("poll", JSON.stringify(poll))
    startTransition(() => save(formData))
  }

  const tooLong = text.length > MAX_TEXT
  const parentOk = !reply || (parentText.trim().length > 0 && parentText.length <= MAX_TEXT)
  const canSave = !pending && !images.processing && !tooLong && parentOk && pollReady(poll) && (text.trim().length > 0 || images.picked.length > 0)
  const error = state.error ?? images.error

  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={(e) => { if (e.key === "Escape" && !pending) onDone() }}
      className="border-b bg-sky-500/5 px-4 py-3"
    >
      <input type="hidden" name="id" value={tweet.id} />
      {reply && (
        <div className="flex gap-3">
          <div className="flex flex-col items-center">
            <ChosenAvatar account={account} />
            <span aria-hidden className="mt-1 w-0.5 grow bg-border" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1 pb-3">
            <AccountChooser accounts={reply.accounts} value={account} onChange={setAccount} disabled={pending} />
            <Textarea
              name="parentText"
              value={parentText}
              onChange={(e) => setParentText(e.target.value)}
              aria-label="The post Andy is replying to"
              className="min-h-16 text-[15px]!"
            />
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <Image src={avatar} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover" />

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Textarea
            name="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Tweet text"
            autoFocus
            className="min-h-16 text-[15px]!"
          />

          <ImageThumbs picker={images} />
          {poll && <PollEditor draft={poll} onChange={setPoll} disabled={pending} />}

          <div>
            <TweetFields tweet={tweet} reply={!!reply} />
            <p className="mt-1.5 text-xs text-muted-foreground">Clear a count to make one up that fits the others.</p>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex items-center gap-2">
            <AddImagesButton picker={images} disabled={pending || poll != null} />
            <AddPollButton
              onAdd={setPoll}
              disabled={pending || poll != null || images.picked.length > 0}
              title={images.picked.length > 0 ? "A tweet can have images or a poll, not both" : undefined}
            />
            <span className={cn("mr-auto text-sm tabular-nums text-muted-foreground", tooLong && "text-destructive")}>
              {text.length}/{MAX_TEXT}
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
      </div>
    </form>
  )
}
