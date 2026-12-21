'use client'

import { useActionState, useRef, useState, useTransition, startTransition } from "react"
import Image from "next/image"
import { ChevronDown, Sparkles } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { draftParentPost, postTweet, type PostState } from "./actions"
import { AccountChooser, ChosenAvatar } from "./account-chooser"
import type { PickerAccount } from "./account-list"
import { TweetFields } from "./tweet-fields"
import { AddImagesButton, ImageThumbs, appendImages, useImagePicker } from "./image-picker"
import { AddPollButton, PollEditor, pollReady } from "./poll-editor"
import type { PollDraft } from "@/lib/polls"

const MAX_TEXT = 1000

// Posts a tweet as Andy. With `reply` (the Replies tab), it's a reply: first the post it answers, from
// an account the poster picks, written by the poster or drafted by the AI ("Write it for me", from
// whatever's in the box as the idea), then Andy's reply to it.
export function Composer({ avatar, reply }: { avatar: string; reply?: { accounts: PickerAccount[] } }) {
  const formRef = useRef<HTMLFormElement>(null)
  const [text, setText] = useState("")
  const images = useImagePicker()
  const { picked, processing } = images
  const [poll, setPoll] = useState<PollDraft | null>(null)
  const [account, setAccount] = useState<PickerAccount | null>(null)
  const [parentText, setParentText] = useState("")
  const [drafting, startDrafting] = useTransition()
  const [draftError, setDraftError] = useState<string>()

  // Called from onSubmit rather than <form action>, so a failed post doesn't reset what was typed
  const [state, post, pending] = useActionState(async (prev: PostState, formData: FormData) => {
    const result = await postTweet(prev, formData)
    if (result.ok) {
      formRef.current?.reset()
      setText("")
      setAccount(null)
      setParentText("")
      images.clear()
      setPoll(null)
    }
    return result
  }, {})

  // The date the post is drafted as of: its own date if given, else the reply's (blank: today)
  function draft() {
    if (!account) return
    const form = new FormData(formRef.current!)
    const date = String(form.get("parentDate") || form.get("date") || "")
    setDraftError(undefined)
    startDrafting(async () => {
      const result = await draftParentPost(account.key, date, parentText)
      if (result.error || !result.account || !result.text) {
        setDraftError(result.error ?? "The model wrote nothing. Try again.")
        return
      }
      setAccount(result.account)
      setParentText(result.text)
    })
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    appendImages(formData, picked)
    if (poll) formData.set("poll", JSON.stringify(poll))
    startTransition(() => post(formData))
  }

  const tooLong = text.length > MAX_TEXT
  const parentTooLong = parentText.length > MAX_TEXT
  const parentReady = !reply || (account != null && parentText.trim().length > 0 && !parentTooLong)
  const canPost = !pending && !processing && !drafting && !tooLong && parentReady && pollReady(poll) && (text.trim().length > 0 || picked.length > 0)
  const error = state.error ?? images.error ?? draftError

  return (
    <form ref={formRef} onSubmit={onSubmit} className="border-b px-4 py-3">
      {reply && (
        <div className="flex gap-3">
          <div className="flex flex-col items-center">
            <ChosenAvatar account={account} />
            <span aria-hidden className="mt-1 w-0.5 grow bg-border" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1 pb-3">
            <AccountChooser accounts={reply.accounts} value={account} onChange={setAccount} disabled={drafting || pending} />
            <Textarea
              name="parentText"
              value={parentText}
              onChange={(e) => setParentText(e.target.value)}
              readOnly={drafting}
              placeholder="Their post (or an idea for it, then Write it for me)"
              aria-label="The post Andy is replying to"
              className="min-h-16 resize-none border-0 bg-transparent! px-0 text-[15px]! shadow-none focus-visible:ring-0"
            />
            <div className="flex items-center gap-2 text-sm">
              <button
                type="button"
                onClick={draft}
                disabled={!account || drafting || pending}
                title={account ? undefined : "Choose an account first"}
                className="-ml-2 flex items-center gap-1.5 rounded-full px-2 py-0.5 font-bold text-sky-500 transition-colors hover:bg-sky-500/10 disabled:opacity-40"
              >
                {drafting ? <Spinner className="size-4" /> : <Sparkles className="size-4" aria-hidden />}
                {drafting ? "Writing…" : "Write it for me"}
              </button>
              <span className={cn("ml-auto tabular-nums text-muted-foreground", parentTooLong && "text-destructive")}>
                {parentText.length}/{MAX_TEXT}
              </span>
            </div>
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
            placeholder={reply ? "Andy's reply" : "What's the latest from league sources?"}
            aria-label={reply ? "Andy's reply" : "Tweet text"}
            className="min-h-20 resize-none border-0 bg-transparent! px-0 text-xl! shadow-none focus-visible:ring-0"
          />

          <ImageThumbs picker={images} />
          {poll && <PollEditor draft={poll} onChange={setPoll} disabled={pending} />}

          <Collapsible className="text-sm">
            <CollapsibleTrigger className="group flex items-center gap-1 text-muted-foreground hover:text-foreground">
              Date and counts
              <ChevronDown className="size-4 transition-transform group-data-[panel-open]:rotate-180" aria-hidden />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <p className="mt-2 text-xs text-muted-foreground">
                Leave any blank: the date defaults to today{reply ? " (their post's, to Andy's reply's)" : ""}, and counts are made up to match the others.
              </p>
              <div className="mt-2"><TweetFields reply={!!reply} /></div>
            </CollapsibleContent>
          </Collapsible>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex items-center gap-3 border-t pt-3">
            <AddImagesButton picker={images} disabled={poll != null} />
            <AddPollButton onAdd={setPoll} disabled={poll != null || picked.length > 0} title={picked.length > 0 ? "A tweet can have images or a poll, not both" : undefined} />

            <span className={cn("ml-auto text-sm tabular-nums text-muted-foreground", tooLong && "text-destructive")}>
              {text.length}/{MAX_TEXT}
            </span>
            <Button type="submit" disabled={!canPost} className="rounded-full bg-sky-500 px-4 font-bold text-white hover:bg-sky-600">
              {pending && <Spinner />}
              {reply ? "Reply" : "Post"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  )
}
