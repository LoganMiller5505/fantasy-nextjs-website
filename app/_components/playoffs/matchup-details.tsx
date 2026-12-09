"use client"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

// A bracket game that opens its details (the tale of the tape) when clicked or tapped
export function MatchupDetails({ label, details, children }: { label: string; details: React.ReactNode; children: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger
        nativeButton={false}
        aria-label={label}
        render={
          <div className="cursor-pointer rounded-lg transition-[filter,box-shadow] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-popup-open:ring-2 data-popup-open:ring-ring dark:hover:brightness-125" />
        }
      >
        {children}
      </PopoverTrigger>
      <PopoverContent side="bottom" className="w-80 p-4">
        {details}
      </PopoverContent>
    </Popover>
  )
}
