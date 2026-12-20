'use client'

import { useRef, useState } from "react"
import { ImagePlus, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import type { TweetImage } from "@/lib/andy-schefter"

export const MAX_IMAGES = 4
const MAX_BYTES = 3 * 1024 * 1024 // matches MAX_UPLOAD_BYTES on the server
const MAX_EDGE = 2048             // the server shrinks again to 1600; this just keeps uploads small

// An image on the tweet already (`id`), or one picked just now (`blob`)
export type Picked = { key: string; name: string; url: string; alt: string } & ({ id: string } | { blob: Blob })

export type ImagePicker = ReturnType<typeof useImagePicker>

// The images being attached to a tweet, starting from those it has (when editing)
export function useImagePicker(initial: TweetImage[] = []) {
  const [picked, setPicked] = useState<Picked[]>(() =>
    initial.map((image) => ({ key: image.id, id: image.id, name: image.alt || "image", url: image.src, alt: image.alt })))
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string>()

  async function addFiles(files: FileList | null) {
    if (!files?.length) return
    setError(undefined)
    const room = MAX_IMAGES - picked.length
    const chosen = Array.from(files).slice(0, room)
    if (files.length > room) setError(`Up to ${MAX_IMAGES} images.`)

    setProcessing(true)
    for (const file of chosen) {
      try {
        const blob = await shrink(file)
        const p = { key: crypto.randomUUID(), blob, name: file.name, url: URL.createObjectURL(blob), alt: "" }
        setPicked((old) => [...old, p])
      } catch (e) {
        setError(e instanceof Error ? e.message : `Couldn't read ${file.name}.`)
      }
    }
    setProcessing(false)
  }

  function remove(key: string) {
    setPicked((old) => old.filter((p) => {
      if (p.key === key && "blob" in p) URL.revokeObjectURL(p.url)
      return p.key !== key
    }))
  }

  function setAlt(key: string, alt: string) {
    setPicked((old) => old.map((p) => (p.key === key ? { ...p, alt } : p)))
  }

  function clear() {
    setPicked((old) => { old.forEach((p) => "blob" in p && URL.revokeObjectURL(p.url)); return [] })
  }

  return { picked, processing, error, addFiles, remove, setAlt, clear }
}

// Puts the images on a form, in order: for each, "media" (its id, or "new"), "alt", and for a new one
// its file in "images"
export function appendImages(formData: FormData, picked: Picked[]) {
  formData.delete("images")
  for (const p of picked) {
    formData.append("media", "id" in p ? p.id : "new")
    formData.append("alt", p.alt)
    if ("blob" in p) formData.append("images", p.blob, p.name)
  }
}

export function ImageThumbs({ picker }: { picker: ImagePicker }) {
  if (picker.picked.length === 0) return null
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {picker.picked.map((p) => (
        <li key={p.key} className="flex flex-col gap-1">
          <div className="relative aspect-square overflow-hidden rounded-xl border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local blob: preview, or the stored image */}
            <img src={p.url} alt="" className="size-full object-cover" />
            <button
              type="button"
              aria-label={`Remove ${p.name}`}
              onClick={() => picker.remove(p.key)}
              className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white hover:bg-black/90"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <Input
            value={p.alt}
            onChange={(e) => picker.setAlt(p.key, e.target.value)}
            placeholder="Alt text"
            aria-label={`Alt text for ${p.name}`}
            className="h-7 text-xs!"
          />
        </li>
      ))}
    </ul>
  )
}

export function AddImagesButton({ picker, disabled }: { picker: ImagePicker; disabled?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => { picker.addFiles(e.target.files); e.target.value = "" }}
      />
      <button
        type="button"
        aria-label="Add images"
        title={picker.picked.length >= MAX_IMAGES ? `Up to ${MAX_IMAGES} images` : "Add images"}
        disabled={disabled || picker.picked.length >= MAX_IMAGES || picker.processing}
        onClick={() => fileRef.current?.click()}
        className="rounded-full p-1.5 text-sky-500 transition-colors hover:bg-sky-500/10 disabled:opacity-40"
      >
        {picker.processing ? <Spinner className="size-5" /> : <ImagePlus className="size-5" aria-hidden />}
      </button>
    </>
  )
}

// Shrinks a picked image so uploads stay small (Vercel caps request bodies at 4.5 MB). GIFs are sent as
// is so they stay animated.
async function shrink(file: File): Promise<Blob> {
  if (file.type === "image/gif") {
    if (file.size > MAX_BYTES) throw new Error(`${file.name} is over 3 MB.`)
    return file
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  } catch {
    throw new Error(`Couldn't read ${file.name}.`)
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

  let blob = await toBlob(canvas, "image/webp")
  // Browsers that can't encode WebP hand back PNG instead; JPEG is much smaller. JPEG has no
  // transparency, so redraw on white first.
  if (blob?.type !== "image/webp") {
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    blob = await toBlob(canvas, "image/jpeg")
  }
  bitmap.close()

  if (!blob) throw new Error(`Couldn't read ${file.name}.`)
  if (blob.size > MAX_BYTES) throw new Error(`${file.name} is too large even after shrinking.`)
  return blob
}

function toBlob(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85))
}
