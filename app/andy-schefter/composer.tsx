'use client'

import { useActionState, useRef, useState, startTransition } from "react"
import Image from "next/image"
import { ChevronDown } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { postTweet, type PostState } from "./actions"
import { TweetFields } from "./tweet-fields"
import { AddImagesButton, ImageThumbs, appendImages, useImagePicker } from "./image-picker"
import { AddPollButton, PollEditor, pollReady } from "./poll-editor"
import type { PollDraft } from "@/lib/polls"

const MAX_TEXT = 1000

// Posts a tweet as Andy, with images or a poll
export function Composer({ avatar }: { avatar: string }) {
  const formRef = useRef<HTMLFormElement>(null)
  const [text, setText] = useState("")
  const images = useImagePicker()
  const { picked, processing } = images
  const [poll, setPoll] = useState<PollDraft | null>(null)

  // Called from onSubmit rather than <form action>, so a failed post doesn't reset what was typed
  const [state, post, pending] = useActionState(async (prev: PostState, formData: FormData) => {
    const result = await postTweet(prev, formData)
    if (result.ok) {
      formRef.current?.reset()
      setText("")
      images.clear()
      setPoll(null)
    }
    return result
  }, {})

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    appendImages(formData, picked)
    if (poll) formData.set("poll", JSON.stringify(poll))
    startTransition(() => post(formData))
  }

  const tooLong = text.length > MAX_TEXT
  const canPost = !pending && !processing && !tooLong && pollReady(poll) && (text.trim().length > 0 || picked.length > 0)
  const error = state.error ?? images.error

  return (
    <form ref={formRef} onSubmit={onSubmit} className="border-b px-4 py-3">
      <div className="flex gap-3">
        <Image src={avatar} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover" />

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Textarea
            name="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What's the latest from league sources?"
            aria-label="Tweet text"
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
                Leave any blank: the date defaults to today, and counts are made up to match the others.
              </p>
              <div className="mt-2"><TweetFields /></div>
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
              Post
            </Button>
          </div>
        </div>
      </div>
    </form>
  )
}
