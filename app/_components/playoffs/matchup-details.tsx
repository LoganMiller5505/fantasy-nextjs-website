"use client"

import { cn } from "cn"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

// Something that opens its details when clicked or tapped: a bracket game's tale of the tape, or a
// final-standings row's season. `className` styles the trigger, `contentClassName` the popover.
export function MatchupDetails({
  label,
  details,
  children,
  className,
  contentClassName,
}: {
  label: string
  details: React.ReactNode
  children: React.ReactNode
  className?: string
  contentClassName?: string
}) {
  return (
    <Popover>
      <PopoverTrigger
        nativeButton={false}
        aria-label={label}
        render={
          <div
            className={cn(
              "cursor-pointer rounded-lg transition-[filter,box-shadow] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-popup-open:ring-2 data-popup-open:ring-ring dark:hover:brightness-125",
              className
            )}
          />
        }
      >
        {children}
      </PopoverTrigger>
      <PopoverContent side="bottom" className={cn("w-80 p-4", contentClassName)}>
        {details}
      </PopoverContent>
    </Popover>
  )
}
