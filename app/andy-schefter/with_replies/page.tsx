import type { Metadata } from "next";
import { Feed } from "../feed";

export const metadata: Metadata = { title: "Posts with replies by Andy Schefter" };

// As on the Posts tab: server actions (writing fan replies, drafting a post) run under this limit
export const maxDuration = 300;

// Andy's replies to the fan accounts' posts (the Replies tab, at Twitter's own URL for it)
export default function AndySchefterRepliesPage() {
    return <Feed tab="replies" />;
}
