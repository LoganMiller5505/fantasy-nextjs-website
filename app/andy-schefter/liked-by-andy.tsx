import Image from "next/image";
import { Heart } from "lucide-react";
import { cn } from "cn";
import { PROFILE } from "@/lib/andy-schefter";

// Twitter's "Liked by the author" mark: Andy's small picture with a heart. Faded and hollow when
// `off` (the poster's toggle, unliked).
export function LikedByAndy({ off }: { off?: boolean }) {
    return (
        <span className={cn("relative inline-flex", off && "opacity-40 grayscale")}>
            <Image src={PROFILE.avatar} alt="" width={18} height={18} className="size-[18px] rounded-full object-cover" />
            <Heart aria-hidden className={cn("absolute -right-1 -bottom-1 size-3 stroke-[2.5]", off ? "text-muted-foreground" : "fill-pink-500 text-pink-500")} />
        </span>
    );
}
