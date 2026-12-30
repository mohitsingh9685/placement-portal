import { CheckCircle, X } from "./icons.js";
import { iconButton } from "./styles.js";

// A confirmation that stays until it is dismissed.
export default function Notice({ children, onDismiss }) {
  return <div role="status" className="mb-1.5 flex items-center gap-3 rounded-xl bg-card shrink-0 py-1 pl-4 pr-1.5 text-[13px] leading-5"><CheckCircle weight="fill" aria-hidden="true" className="h-5 w-5 shrink-0 text-success" /><span className="min-w-0 flex-1 break-words">{children}</span><button type="button" aria-label="Dismiss message" onClick={onDismiss} className={iconButton}><X weight="bold" className="h-3.5 w-3.5" /></button></div>;
}
