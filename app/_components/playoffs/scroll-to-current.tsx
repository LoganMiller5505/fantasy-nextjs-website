"use client"

import { useLayoutEffect, useRef } from "react"

// A sideways-scrolling row that opens on its current column (the child marked `data-current`) rather
// than its first, when the row is too wide for the screen. It moves only once, on load, so a later
// refresh of the live scores never pulls the row back from where someone scrolled it.
export function ScrollToCurrent({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = ref.current
    const current = row?.querySelector<HTMLElement>("[data-current]")
    if (!row || !current || row.scrollWidth <= row.clientWidth) return
    const pad = parseFloat(getComputedStyle(row).paddingLeft) || 0
    row.scrollLeft += current.getBoundingClientRect().left - row.getBoundingClientRect().left - pad
  }, [])
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
