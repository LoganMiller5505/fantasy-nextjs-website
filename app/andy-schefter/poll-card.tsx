import { cn } from "cn";
import type { Poll } from "@/lib/andy-schefter";

// A finished Twitter poll: each option's bar and share, the winner in bold
export function PollCard({ poll }: { poll: Poll }) {
    const top = Math.max(...poll.shares);
    return (
        <div className="mt-2 flex flex-col gap-1.5">
            <ul className="flex flex-col gap-1.5" aria-label="Poll results">
                {poll.options.map((option, i) => {
                    const winner = poll.shares[i] === top;
                    return (
                        <li key={i} className="relative flex items-center justify-between overflow-hidden rounded-md px-3 py-1.5 text-[15px]">
                            <span
                                aria-hidden
                                className={cn("absolute inset-y-0 left-0 rounded-md", winner ? "bg-sky-500/30" : "bg-muted")}
                                style={{ width: `${Math.max(poll.shares[i], 1)}%` }}
                            />
                            <span className={cn("relative truncate", winner && "font-bold")}>{option}</span>
                            <span className={cn("relative ml-3 shrink-0 tabular-nums", winner && "font-bold")}>{poll.shares[i]}%</span>
                        </li>
                    );
                })}
            </ul>
            <p className="text-sm text-muted-foreground">
                {poll.votes.toLocaleString("en-US")} votes · Final results
            </p>
        </div>
    );
}
