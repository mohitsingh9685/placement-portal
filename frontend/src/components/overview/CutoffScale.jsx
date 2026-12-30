import { cn } from "@/lib/utils";

// Every listed role's CGPA cutoff as a dot on one scale, with the student's own CGPA as the line.
export default function CutoffScale({ roles, cgpa, compact = false }) {
  const low = Math.max(0, Math.floor(Math.min(cgpa, roles[0].cutoff) - 0.5)), position = value => (value - low) / (10 - low) * 100, stacks = {};
  const dots = roles.map(role => { const level = stacks[role.cutoff] = (stacks[role.cutoff] ?? -1) + 1; return { ...role, level }; });
  const tallest = Math.max(...Object.values(stacks)) + 1, step = Math.min(14, (compact ? 52 : 80) / tallest);
  return <div className="shrink-0 pt-1">
    <div role="group" aria-label={`Cutoffs for ${roles.length} roles between ${roles[0].cutoff} and ${roles.at(-1).cutoff}. Your CGPA is ${cgpa}`} className={cn("relative mx-2 border-b border-foreground/30", compact ? "h-[68px]" : "h-[96px] [@media(min-width:1024px)_and_(max-height:720px)]:h-[76px]")}>
      <span aria-hidden="true" style={{ left: 0, width: `${position(cgpa)}%` }} className="ticks absolute bottom-0 h-2 text-tick" />
      {dots.map(role => <span key={role.id} tabIndex={0} title={`${role.company}, ${role.role}: ${role.cutoff}`} aria-label={`${role.company}, ${role.role}: ${role.cutoff}`} style={{ left: `${position(role.cutoff)}%`, bottom: 4 + role.level * step }} className={cn("absolute h-[11px] w-[11px] -translate-x-1/2 rounded-full border-[1.5px] border-foreground outline-none ring-2 ring-card hover:scale-125 focus-visible:scale-125", role.cutoff <= cgpa ? "bg-foreground" : "bg-card")} />)}
      <span aria-hidden="true" style={{ left: `${position(cgpa)}%` }} className="absolute bottom-0 top-0 w-[3px] -translate-x-1/2 bg-brand ring-1 ring-foreground/20" />
    </div>
    <div aria-hidden="true" className="relative mx-2 mt-1 h-4 text-[11px] leading-4 text-muted-foreground">{Array.from({ length: 11 - low }, (_, index) => <span key={index} style={{ left: `${position(low + index)}%` }} className="absolute -translate-x-1/2">{low + index}</span>)}</div>
  </div>;
}
