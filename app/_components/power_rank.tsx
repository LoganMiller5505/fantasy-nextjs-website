import { ArrowUp, ArrowDown, Minus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Author, PowerRankInfo } from "@/lib/power-rankings";
import type { PlayoffStatus } from "@/lib/playoffs/status";
import { cn } from "cn";

function RankChange({ newRank, oldRank }: { newRank: number; oldRank?: number }) {
    const delta = oldRank == null ? 0 : oldRank - newRank;
    if (delta > 0) {
        return <Badge className="bg-green-500/15 text-green-600 dark:text-green-400"><ArrowUp />+{delta}</Badge>;
    }
    if (delta < 0) {
        return <Badge variant="destructive"><ArrowDown />{delta}</Badge>;
    }
    return <Badge className="bg-yellow-500/15 text-yellow-600 dark:text-yellow-400"><Minus />0</Badge>;
}

// Where the team stands in the playoffs, shown on its card while they're on. Medal colors for the
// top three, green while alive, grey once out; the loser's bracket heats up from teal (safe) through
// yellow (toilet bowl watch) and orange (in the toilet bowl) to red (last place).
const TONE: Record<PlayoffStatus["tone"], string> = {
    champion: "bg-amber-400/20 font-semibold text-amber-700 before:bg-amber-500 dark:text-amber-300 dark:before:bg-amber-400",
    alive: "bg-green-500/10 text-green-700 before:bg-green-600 dark:text-green-400 dark:before:bg-green-400",
    second: "bg-slate-400/20 text-slate-600 before:bg-slate-400 dark:text-slate-200 dark:before:bg-slate-300",
    third: "bg-[#b87333]/15 text-[#8c5323] before:bg-[#b87333] dark:text-[#e0a370] dark:before:bg-[#d08a4c]",
    out: "bg-muted text-muted-foreground before:bg-muted-foreground/60",
    safe: "bg-teal-500/10 text-teal-700 before:bg-teal-500 dark:text-teal-300 dark:before:bg-teal-400",
    watch: "bg-yellow-400/25 text-yellow-800 before:bg-yellow-500 dark:text-yellow-300 dark:before:bg-yellow-400",
    bowl: "bg-orange-500/15 text-orange-700 before:bg-orange-500 dark:text-orange-400 dark:before:bg-orange-400",
    last: "bg-red-500/10 text-red-700 before:bg-red-600 dark:text-red-400 dark:before:bg-red-400",
};

function StatusLine({ status }: { status: PlayoffStatus }) {
    return (
        <span className={cn("mt-1 inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium before:size-1.5 before:rounded-full before:content-['']", TONE[status.tone])}>
            {status.label}
        </span>
    );
}

export function PowerRank({ name, alias, newRank, oldRank, record, logoPath, description, loganDescription, andyDescription, author, status }: PowerRankInfo & { author: Author; status?: PlayoffStatus }) {
    const text = (author === 'andy' ? andyDescription : loganDescription) ?? description;
    return (
        <Card>
            <CardHeader>
                <div className="flex items-center gap-3">
                    <Avatar className="size-12">
                        <AvatarImage src={logoPath} alt={`${alias} logo`} />
                        <AvatarFallback>{name[0]}</AvatarFallback>
                    </Avatar>
                    <div>
                        <CardTitle className="text-lg">
                            <span className="text-muted-foreground tabular-nums">#{newRank}</span> {name}
                        </CardTitle>
                        <CardDescription>{alias}</CardDescription>
                        {status && <StatusLine status={status} />}
                    </div>
                </div>
                <CardAction>
                    <div className="flex items-center gap-2">
                        <Badge variant="outline" className="tabular-nums">{record}</Badge>
                        <RankChange newRank={newRank} oldRank={oldRank} />
                    </div>
                </CardAction>
            </CardHeader>
            <CardContent className="text-base">
                {text}
                {oldRank != null && <span className="block text-sm text-muted-foreground">Last week: #{oldRank}</span>}
            </CardContent>
        </Card>
    )
}
