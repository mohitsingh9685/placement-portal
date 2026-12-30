import { useEffect, useRef } from "react";
import { Lock } from "../icons.js";
import { entryTitle } from "../../utils/support.js";
import { formatPortalDate } from "../../utils/studentExperience.js";
import { cn } from "@/lib/utils";

function Message({ title, at, body, mine, tone }) {
  return <li className={cn("max-w-[min(680px,88%)] rounded-xl px-4 py-2.5", mine && "ml-auto", tone)}>
    <p className="flex flex-wrap items-baseline justify-between gap-x-5 text-[12px] leading-5"><span className="flex items-center gap-1.5">{title}</span><time dateTime={at} className="opacity-70">{formatPortalDate(at).replace(" IST", "")}</time></p>
    <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-[21px]">{body}</p>
  </li>;
}

// The reader's own side is on the right. Staff-only entries never arrive in the student's data.
export default function QueryThread({ query, staff = false }) {
  const end = useRef(null), count = query.entries.length;
  useEffect(() => { const box = end.current?.parentElement; if (count && box) box.scrollTop = box.scrollHeight; }, [count, query._id]);
  return <ol aria-label="Conversation" className="fill flex flex-col gap-1.5 px-4 py-3">
    <Message title={staff ? query.studentName : "You"} at={query.createdAt} body={query.message} mine={!staff} tone="bg-muted" />
    {query.entries.map(entry => entry.kind === "ASSIGNED"
      ? <li key={entry._id} className="whitespace-pre-wrap break-words px-2 py-1 text-center text-[12px] leading-5 text-muted-foreground">{entry.authorName}: {entry.body}</li>
      : <Message key={entry._id} at={entry.at} body={entry.body} mine={staff === (entry.from === "TEAM")} title={<>{entry.kind === "NOTE" && <Lock weight="fill" aria-hidden="true" className="h-3 w-3" />}{entryTitle(entry, staff)}</>}
        tone={entry.kind === "NOTE" ? "border border-dashed border-foreground/30" : entry.kind === "REJECTED" ? "bg-destructive/10" : entry.from === "TEAM" ? "bg-brand/25 dark:bg-brand/15" : "bg-muted"} />)}
    <li ref={end} aria-hidden="true" />
  </ol>;
}
