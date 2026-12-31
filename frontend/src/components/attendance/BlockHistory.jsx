import { cn } from "@/lib/utils";
import { blockLength, blockOutcome, shortDate } from "../../utils/attendance.js";

export default function BlockHistory({ blocks, className }) {
  return <ul className={cn("divide-y divide-border", className)}>{blocks.map(block => <li key={block._id} className="px-4 py-3">
    <p className="break-words text-[14px] leading-5">{block.reason}</p>
    <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">{[shortDate(block.createdAt), blockLength(block), blockOutcome(block), block.byName && `By ${block.byName}`].filter(Boolean).join(" · ")}</p>
    {block.liftReason && <p className="mt-1 break-words text-[13px] leading-5">{block.liftedByName ? `${block.liftedByName}: ` : ""}{block.liftReason}</p>}
  </li>)}</ul>;
}
