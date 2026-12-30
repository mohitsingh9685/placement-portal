import CountUp from "../reactbits/CountUp.jsx";
import { cn } from "@/lib/utils";

const fills = { brand: "bg-brand", ink: "bg-foreground", soft: "bg-tick/50" };

export function BigNumber({ value, suffix, decimals = 0, className }) {
  const shown = Number(value).toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return <p className={cn("flex items-start justify-center text-[34px] font-normal leading-none tracking-[-0.03em]", className)}>
    <span className="sr-only">{shown}{suffix}</span>
    <span aria-hidden="true"><CountUp to={Number(value)} duration={0.9} decimals={decimals} separator="," trigger="load" /></span>
    {suffix && <span aria-hidden="true" className="ml-0.5 mt-0.5 text-[11px] tracking-normal">{suffix}</span>}
  </p>;
}

export function Stat({ value, label, tone, align = "left" }) {
  return <div className={cn("min-w-0", align === "right" && "text-right")}>
    <p className="text-[14px] leading-5">{typeof value === "number" ? value.toLocaleString("en-IN") : value}</p>
    <p className={cn("flex items-center gap-1.5 text-[12px] leading-5 text-muted-foreground", align === "right" && "justify-end")}>
      {tone && <span aria-hidden="true" className={cn("h-2 w-2 shrink-0 rounded-[2px]", fills[tone])} />}<span className="truncate">{label}</span>
    </p>
  </div>;
}

function Tip({ children, className }) {
  return <span role="tooltip" className={cn("pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-[220px] -translate-x-1/2 rounded-md bg-foreground px-2.5 py-1.5 text-center text-[12px] leading-4 text-background opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100", className)}>{children}</span>;
}

// Solid blocks are the named parts; fine ticks are whatever is left of the total.
export function SegmentBar({ total, segments, rest, label }) {
  const used = segments.reduce((sum, part) => sum + part.value, 0), left = Math.max(0, total - used);
  const summary = [...segments.map(part => `${part.label} ${part.value}`), `${rest} ${left}`].join(", ");
  return <div role="img" aria-label={`${label}: ${summary}`} className="flex h-[31px] items-end gap-[2px]">
    {segments.filter(part => part.value > 0).map((part, index) => <span key={part.label} style={{ flexGrow: part.value, animationDelay: `${index * 90}ms` }} className="group relative h-full min-w-[6px] basis-0">
      <span className={cn("grow-x block h-full", fills[part.tone])} style={{ animationDelay: `${index * 90}ms` }} /><Tip>{part.label}: {part.value.toLocaleString("en-IN")}</Tip>
    </span>)}
    {used > 0 && left > 0 && <span className="h-full w-px shrink-0 bg-foreground" />}
    {(left > 0 || total === 0) && <span style={{ flexGrow: left || 1 }} className="group relative flex h-full min-w-[6px] basis-0 items-end">
      <span className="ticks block h-[19px] w-full text-tick" /><Tip>{total === 0 ? "Nothing to show yet" : `${rest}: ${left.toLocaleString("en-IN")}`}</Tip>
    </span>}
  </div>;
}

const RADIUS = 118, CENTER = 140;
const point = degrees => { const angle = (180 - degrees) * Math.PI / 180; return [CENTER + RADIUS * Math.cos(angle), 134 - RADIUS * Math.sin(angle)]; };
const arc = (from, to) => { const [x1, y1] = point(from), [x2, y2] = point(to); return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${RADIUS} ${RADIUS} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`; };

// `steps` draws one arc per item (a checklist); otherwise a continuous share of the half circle.
export function Gauge({ value, steps, label, children }) {
  const share = steps ? steps.filter(step => step.complete).length / steps.length : value / 100;
  const end = Math.max(0, Math.min(180, share * 180)), [dotX, dotY] = point(end), gap = 1.6;
  const ordered = steps && [...steps].sort((a, b) => Number(b.complete) - Number(a.complete));
  return <div className="relative">
    <svg viewBox="0 0 280 140" role="img" aria-label={label} className="block w-full overflow-visible">
      <path d={arc(0, 180)} fill="none" strokeWidth="1.5" className="stroke-tick/60" />
      {ordered ? ordered.map((step, index) => {
        const size = 180 / ordered.length;
        return <path key={step.label} d={arc(index * size + (index ? gap : 0), (index + 1) * size - (index < ordered.length - 1 ? gap : 0))} fill="none" strokeWidth={step.complete ? 9 : 5} className={step.complete ? "stroke-foreground" : "stroke-tick/40"}><title>{step.label}: {step.complete ? "done" : "missing"}</title></path>;
      }) : end > 0 && <>
        <path d={arc(0, end)} fill="none" strokeWidth="9" className="stroke-foreground/25" />
        <path d={arc(Math.max(0, end - Math.min(26, end * 0.35)), end)} fill="none" strokeWidth="9" className="stroke-foreground" />
      </>}
      {end > 0 && <circle cx={dotX} cy={dotY} r="7" strokeWidth="2" className="fill-brand stroke-card" />}
    </svg>
    <div className="absolute inset-x-0 bottom-1">{children}</div>
  </div>;
}

// A bar chart drawn as bundles of fine lines. Each item's height is its real value.
// `fill` takes the panel's spare height instead of a fixed one.
export function TickColumns({ items, max, label, height = 96, marker, dense = true, showLabels = true, showValues = false, fill = false }) {
  const top = max ?? Math.max(1, ...items.map(item => item.value));
  return <div role="group" aria-label={label} className={cn("flex w-full", fill ? "min-h-[110px] flex-1 lg:min-h-[60px] items-stretch" : "items-end", items.length > 24 ? "gap-[2px]" : "gap-[5px]")}>
    {items.map((item, index) => <div key={item.id} tabIndex={0} aria-label={item.tip} className={cn("group relative min-w-0 flex-1 outline-none", fill && "flex flex-col")}>
      <Tip className={cn(items.length > 3 && index / items.length < 0.25 && "left-0 translate-x-0", items.length > 3 && (index + 1) / items.length > 0.75 && "left-auto right-0 translate-x-0")}>{item.tip}</Tip>
      <div className={cn("relative flex flex-col justify-end", fill && "min-h-0 flex-1")} style={fill ? undefined : { height: height + (showValues ? 22 : 0) }}>
        {showValues && <p aria-hidden="true" className="mb-1.5 text-[13px] leading-4">{item.value.toLocaleString("en-IN")}</p>}
        <span className={cn("absolute inset-x-0 bottom-0 h-[6px] text-tick", dense ? "ticks-dense" : "ticks")} />
        <span style={{ height: fill ? `calc((100% - ${showValues ? 22 : 0}px) * ${item.value / top})` : Math.max(item.value > 0 ? 6 : 0, item.value / top * height), minHeight: item.value > 0 ? 6 : 0, animationDelay: `${index * 25}ms` }} className={cn("grow-y relative block w-full shrink-0 transition-opacity group-hover:opacity-70 group-focus-visible:opacity-70", dense ? "ticks-dense" : "ticks", item.tone === "brand" ? "text-brand" : item.tone === "ink" ? "text-foreground" : "text-tick")}>
          {item.part > 0 && <span style={{ height: `${item.part / item.value * 100}%` }} className={cn("absolute inset-x-0 bottom-0 bg-card text-foreground", dense ? "ticks-dense" : "ticks")} />}
        </span>
        {marker === index && <span aria-hidden="true" className="absolute -left-[3px] bottom-0 w-[2px] bg-brand" style={{ height: height + 10 }} />}
      </div>
      {showLabels && <p aria-hidden="true" className="mt-2 truncate text-[11px] leading-4 text-muted-foreground">{item.label}</p>}
    </div>)}
  </div>;
}
