import { useEffect, useRef } from "react";
import StudentDetailDialog from "./StudentDetailDialog.jsx";
import { X } from "./icons.js";
import { iconButton } from "./styles.js";
import { cn } from "@/lib/utils";

// A panel that slides in from the right (full screen on phones), built on the accessible native dialog.
export default function DetailDrawer({ labelledBy, busy, onClose, kicker, title, detail, closeLabel, actions, wide = false, children }) {
  return <StudentDetailDialog labelledBy={labelledBy} busy={busy} onClose={onClose} className={cn("student-detail-drawer", wide && "student-detail-drawer-wide")} bodyClassName="h-full !max-h-none">
    <header className="flex shrink-0 items-start justify-between gap-4 px-5 pb-5 pt-6 sm:px-8 sm:pt-8">
      <div className="min-w-0"><p className="text-[13px] leading-5 text-muted-foreground">{kicker}</p><h2 id={labelledBy} className="mt-1.5 break-words text-[28px] font-normal leading-[1.1] tracking-[-0.025em] sm:text-[34px]">{title}</h2>{detail && <p className="mt-2 break-words text-[14px] leading-5 text-muted-foreground">{detail}</p>}</div>
      <div className="flex shrink-0 items-center gap-1.5">{actions}<button type="button" autoFocus aria-label={closeLabel} disabled={busy} onClick={onClose} className={cn(iconButton, "bg-muted")}><X weight="bold" className="h-4 w-4" /></button></div>
    </header>
    {children}
  </StudentDetailDialog>;
}

export function DetailTabs({ id, label, tabs, tab, disabled, onChange }) {
  const refs = useRef([]);
  // Keep the chosen tab visible when the row is wider than the screen.
  useEffect(() => { refs.current[tabs.findIndex(item => item.key === tab)]?.scrollIntoView({ block: "nearest", inline: "center" }); }, [tab, tabs]);
  function move(event, index) {
    const offset = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const next = offset ? (index + offset + tabs.length) % tabs.length : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : null;
    if (next === null || disabled) return;
    event.preventDefault(); onChange(tabs[next].key); refs.current[next]?.focus();
  }
  return <div role="tablist" aria-label={label} className="flex shrink-0 gap-0.5 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:px-8">{tabs.map((item, index) => <button key={item.key} ref={node => { refs.current[index] = node; }} type="button" role="tab" id={`${id}-tab-${item.key}`} aria-controls={`${id}-panel-${item.key}`} aria-selected={tab === item.key} tabIndex={tab === item.key ? 0 : -1} disabled={disabled} onClick={() => onChange(item.key)} onKeyDown={event => move(event, index)} className={cn("shrink-0 rounded-lg px-3.5 py-2 text-[13px] leading-5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:text-[14px]", tab === item.key ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>{item.label}{item.alert && <span role="img" aria-label={item.alert} className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-warning align-middle" />}</button>)}</div>;
}
export const DetailPanel = ({ id, name, tab, className, children }) => <section role="tabpanel" id={`${id}-panel-${name}`} aria-labelledby={`${id}-tab-${name}`} hidden={tab !== name} tabIndex={0} className={cn("outline-none", className)}>{children}</section>;
