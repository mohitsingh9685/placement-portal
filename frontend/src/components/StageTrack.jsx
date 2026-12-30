import { applicationProgress } from "../utils/applicationProgress.js";
import { applicationStatus } from "../utils/studentExperience.js";
import { SELECTED } from "../utils/overview.js";
import { cn } from "@/lib/utils";

// Finished stages are solid, the current one is green, stages still to come are ticks.
export default function StageTrack({ application, showNames = false }) {
  const progress = applicationProgress(application), stages = progress.stages.length ? progress.stages : [{ key: "only", name: progress.name }];
  const won = SELECTED.includes(application.status), at = won ? stages.length - 1 : Math.max(progress.index, 0);
  const bar = index => cn("grow-x block h-[14px] w-full", progress.ended ? index <= at ? "bg-tick" : "ticks text-tick" : index < at ? "bg-foreground" : index === at ? "bg-brand" : "ticks text-tick");
  if (!showNames) return <div role="img" aria-label={progress.position || applicationStatus(application.status)} className="flex gap-[2px]">{stages.map((stage, index) => <span key={stage.key} className={bar(index)} style={{ animationDelay: `${index * 70}ms` }} />)}</div>;
  return <ol aria-label="Recruitment plan when you applied" className={cn("grid gap-x-[2px]", showNames === "row" ? "auto-cols-fr grid-flow-col" : "gap-y-3 sm:auto-cols-fr sm:grid-flow-col")}>{stages.map((stage, index) => <li key={stage.key} aria-current={index === at && !progress.ended && !won ? "step" : undefined} className="min-w-0">
    <span aria-hidden="true" className={bar(index)} style={{ animationDelay: `${index * 70}ms` }} />
    <span className={cn("block pr-2 text-[12px] leading-4", showNames === "row" ? "mt-1 truncate" : "mt-2 break-words", index === at ? "text-foreground" : "text-muted-foreground")}>{stage.name}</span>
  </li>)}</ol>;
}
