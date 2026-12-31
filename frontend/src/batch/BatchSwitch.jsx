import { GraduationCap } from "../components/icons.js";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.jsx";
import usePagedQuery from "../hooks/usePagedQuery.js";
import { cn } from "@/lib/utils";
import { batchLabel, batchOptions } from "../utils/batch.js";
import { plural } from "../utils/overview.js";
import useBatch from "./useBatch.js";

// Sits beside the logo because it changes every admin page.
export default function BatchSwitch() {
  const { batch, setBatch } = useBatch(), list = usePagedQuery("/admin/batches"), year = /^\d/.test(batch);
  return <Select value={batch || "all"} onValueChange={next => setBatch(next === "all" ? "" : next)}>
    <SelectTrigger aria-label={`Batch: ${batchLabel(batch)}`} className={cn("h-9 w-auto shrink-0 gap-1.5 rounded-lg border-border px-2.5 text-[13px] shadow-none focus:ring-1", batch ? "tone-violet tone-tint border-transparent font-medium" : "bg-card")}>
      <GraduationCap weight="fill" aria-hidden="true" className="h-4 w-4 shrink-0" />
      <SelectValue><span className="whitespace-nowrap text-foreground"><span className="sm:hidden">{year ? batch : batch ? "No batch" : "All"}</span><span className="max-sm:hidden">{batchLabel(batch)}</span></span></SelectValue>
    </SelectTrigger>
    <SelectContent>{batchOptions(list.data || list.last, batch).map(([id, students]) => <SelectItem key={id || "all"} value={id || "all"}>
      <span className="flex items-baseline gap-3"><span className="min-w-[84px]">{batchLabel(id)}</span>{students != null && <span className="text-[12px] text-muted-foreground">{plural(students, "student")}</span>}</span></SelectItem>)}</SelectContent>
  </Select>;
}
