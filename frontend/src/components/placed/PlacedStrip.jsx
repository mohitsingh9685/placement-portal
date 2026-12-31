import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import usePagedQuery from "../../hooks/usePagedQuery.js";
import { ArrowUpRight, Trophy } from "../icons.js";
import { focusRing } from "../styles.js";
import { cn } from "@/lib/utils";
import { branchLabel } from "../../utils/academics.js";
import { stripCount, stripPeople } from "../../utils/placed.js";
import PlacedPhoto from "./PlacedPhoto.jsx";

// One slim row of recently placed students that changes every few seconds. Opens the full page.
export default function PlacedStrip() {
  const people = usePagedQuery("/placed", { limit: 20 }).data?.entries || [], total = people.length;
  const [count, setCount] = useState(4), [at, setAt] = useState(0), [held, setHeld] = useState(false);
  const measure = useCallback(node => { const observer = new ResizeObserver(([entry]) => setCount(stripCount(entry.contentRect.width))); observer.observe(node); return () => observer.disconnect(); }, []);
  // Waits while someone is reading it, and stays still for people who ask for less motion.
  useEffect(() => {
    if (held || total <= count || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => { if (!document.hidden) setAt(old => (old + count) % total); }, 5000);
    return () => clearInterval(timer);
  }, [held, total, count]);
  if (!total) return null;

  return <Link to="/placed" aria-label="Placed students. See everyone" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
    className={cn("flex shrink-0 items-center gap-4 rounded-xl bg-card px-4 py-2.5 max-md:flex-col max-md:items-stretch max-md:gap-2.5", focusRing)}>
    <span className="flex shrink-0 items-center gap-3"><span aria-hidden="true" className="tone-green tone-tint flex h-9 w-9 items-center justify-center rounded-lg"><Trophy weight="fill" className="h-[18px] w-[18px]" /></span><span className="text-[16px] font-medium leading-6 tracking-[-0.01em]">Placed</span><ArrowUpRight weight="bold" aria-hidden="true" className="ml-auto h-3.5 w-3.5 md:hidden" /></span>
    <span ref={measure} className="min-w-0 flex-1"><span key={at} className="placed-in grid gap-x-6 gap-y-2.5 md:grid-cols-[repeat(var(--people),minmax(0,1fr))]" style={{ "--people": count }}>
      {stripPeople(people, at, count).map(person => <span key={person._id} className="flex min-w-0 items-center gap-3">
        <PlacedPhoto name={person.name} src={person.photo} size={96} className="h-10 w-10 rounded-lg text-[14px]" />
        <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2 text-[14px] leading-5"><span className="truncate font-medium">{person.name}</span><span className="max-w-[55%] shrink-0 truncate font-medium text-[color:var(--green)]">{person.package}</span></span><span className="block truncate text-[13px] leading-5 text-muted-foreground">{person.company} · {branchLabel(person.branch)}</span></span>
      </span>)}
    </span></span>
    <ArrowUpRight weight="bold" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 max-md:hidden" />
  </Link>;
}
