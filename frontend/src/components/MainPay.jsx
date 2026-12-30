import { mainCompensation } from "../utils/compensation.js";

// The main CTC or stipend on one line. The dots say there is more; hover them, or open the drive, to read it.
export default function MainPay({ company }) {
  const { label, more, text } = mainCompensation(company);
  return <span className="flex min-w-0 items-baseline"><span title={more ? undefined : text} className="truncate">{label}</span>{more && <><span aria-hidden="true" title={text} className="relative z-10 -my-1 shrink-0 cursor-help px-1 py-1 text-muted-foreground">…</span><span className="sr-only">, more details on the drive page</span></>}</span>;
}
