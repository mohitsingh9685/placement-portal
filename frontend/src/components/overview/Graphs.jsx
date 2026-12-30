import { useId } from "react";
import { cn } from "@/lib/utils";

const Tip = ({ children }) => <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-max max-w-[200px] -translate-x-1/2 rounded-md bg-foreground px-2.5 py-1.5 text-center text-[12px] leading-4 text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{children}</span>;
// Dashed lines with their values, from the top of the scale down to its base.
const Grid = ({ min = 0, top, steps = 3 }) => <div aria-hidden="true" className="absolute inset-y-0 -left-8 right-0 flex flex-col justify-between">{Array.from({ length: steps + 1 }, (_, line) => <div key={line} className="flex h-0 items-center gap-2"><span className="w-6 shrink-0 text-right text-[12px] leading-none text-muted-foreground">{(top - (top - min) / steps * line).toLocaleString("en-IN")}</span><span className={cn("flex-1 border-t border-border", line < steps && "border-dashed")} /></div>)}</div>;
// The smallest round number above the largest value that splits into three whole steps.
const ceiling = value => { const size = 10 ** Math.floor(Math.log10(Math.max(value, 1))); return [1.2, 1.5, 2.4, 3, 4.5, 6, 9, 12, 15].map(step => Math.round(step * size)).find(top => top % 3 === 0 && top >= value * 1.02); };

// `min` and `max` fix the scale, for marks that never start at zero.
export function AreaChart({ points, tone, label, min = 0, max }) {
  const id = useId(), top = max ?? ceiling(Math.max(...points.map(point => point.value))), x = index => (index + 0.5) / points.length * 100, y = value => 100 - (value - min) / (top - min) * 100;
  const line = points.map((point, index) => `${index ? "L" : "M"}${x(index)} ${y(point.value)}`).join("");
  return <div role="group" aria-label={label} className={`tone-${tone} mt-6 flex min-h-[120px] flex-1 flex-col lg:min-h-0`}>
    <div className="relative ml-8 min-h-0 flex-1"><Grid min={min} top={top} steps={max ? max - min : 3} />
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--tone)" stopOpacity="0.38" /><stop offset="1" stopColor="var(--tone)" stopOpacity="0.02" /></linearGradient></defs>
        <path d={`${line}L${x(points.length - 1)} 100L${x(0)} 100Z`} fill={`url(#${id})`} /><path d={line} fill="none" stroke="var(--tone)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute inset-0 flex">{points.map(point => <div key={point.id} tabIndex={0} aria-label={point.tip} className="group relative flex-1 outline-none"><span style={{ top: `${y(point.value)}%` }} className="absolute left-1/2 h-0 w-0">
        <span className="absolute -left-[5px] -top-[5px] h-2.5 w-2.5 rounded-full border-[2.5px] border-[color:var(--tone)] bg-card transition-transform group-hover:scale-150 group-focus-visible:scale-150" /><Tip>{point.tip}</Tip></span></div>)}</div>
    </div>
    <div aria-hidden="true" className="ml-8 mt-2 flex shrink-0 text-center text-[12px] leading-4 text-muted-foreground">{points.map(point => <span key={point.id} className="min-w-0 flex-1 truncate">{point.label}</span>)}</div>
  </div>;
}

// Columns made of one or more parts, stacked from the bottom. `line` marks a level across the chart.
export function BarChart({ items, label, max, line }) {
  const total = item => item.parts.reduce((sum, part) => sum + part.value, 0), top = max ?? ceiling(Math.max(...items.map(total)));
  return <div role="group" aria-label={label} className="mt-6 flex min-h-[120px] flex-1 flex-col lg:min-h-0">
    <div className="relative ml-8 min-h-0 flex-1"><Grid top={top} steps={max ? max / 2 : 3} />
      <div className="absolute inset-0 flex">{items.map((item, index) => <div key={item.id} tabIndex={0} aria-label={item.tip} className="group relative flex flex-1 items-end justify-center px-1.5 outline-none">
        <div style={{ height: `${total(item) / top * 100}%`, animationDelay: `${index * 40}ms` }} className="grow-y relative w-full max-w-[52px]"><Tip>{item.tip}</Tip>
          <div className="flex h-full flex-col-reverse gap-[2px] overflow-hidden rounded-t-md transition-opacity group-hover:opacity-80">{item.parts.filter(part => part.value > 0).map(part => <span key={part.label} style={{ flexGrow: part.value }} className={`tone-${part.tone} tone-fill basis-0`} />)}</div></div>
      </div>)}</div>
      {line && <div style={{ bottom: `${line.value / top * 100}%` }} className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-foreground"><span className="absolute -top-3 left-0 rounded-md bg-foreground px-2 text-[12px] leading-5 text-background">{line.label}</span></div>}
    </div>
    <div aria-hidden="true" className="ml-8 mt-2 flex shrink-0 text-center text-[12px] leading-4 text-muted-foreground">{items.map(item => <span key={item.id} className="min-w-0 flex-1 truncate px-0.5">{item.label}</span>)}</div>
  </div>;
}

export const Legend = ({ items }) => <ul className="flex items-center gap-4 text-[13px] leading-5 text-muted-foreground">{items.map(([name, tone]) => <li key={name} className="flex items-center gap-1.5"><span aria-hidden="true" className={`tone-${tone} tone-fill h-2.5 w-2.5 rounded-[3px]`} />{name}</li>)}</ul>;

const SIZE = 42, AROUND = 2 * Math.PI * SIZE;
export function Donut({ parts, value, caption }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0), shown = parts.filter(part => part.value > 0), gap = shown.length > 1 ? 1.6 : 0;
  const arcs = shown.map((part, index) => ({ ...part, length: Math.max(part.value / total * AROUND - gap, 0.6), start: shown.slice(0, index).reduce((sum, before) => sum + before.value, 0) / total * AROUND }));
  return <div className="mt-2 flex min-h-[170px] flex-1 items-center gap-5 lg:min-h-0">
    <div className="relative aspect-square h-full max-h-[210px] min-w-0 max-w-[48%] shrink-0"><svg viewBox="0 0 100 100" aria-hidden="true" className="h-full w-full -rotate-90">
      <circle cx="50" cy="50" r={SIZE} fill="none" strokeWidth="13" className="stroke-muted" />
      {arcs.map(arc => <circle key={arc.label} cx="50" cy="50" r={SIZE} fill="none" strokeWidth="13" stroke="var(--tone)" strokeDasharray={`${arc.length} ${AROUND - arc.length}`} strokeDashoffset={-arc.start} className={`tone-${arc.tone}`} />)}</svg>
      <p className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-[28px] font-medium leading-8 tracking-[-0.03em]">{value}</span><span className="text-[12px] leading-4 text-muted-foreground">{caption}</span></p></div>
    <ul className="min-w-0 flex-1 space-y-1 [@media(min-width:1024px)_and_(max-height:720px)]:space-y-0.5">{parts.map(part => <li key={part.label} className={cn("flex items-center gap-2.5 rounded-lg bg-muted/70 px-2.5 py-1.5 text-[13px] leading-5 [@media(min-width:1024px)_and_(max-height:720px)]:py-0.5", !part.value && "opacity-55")}><span aria-hidden="true" className={`tone-${part.tone} tone-fill h-3 w-3 shrink-0 rounded-[4px]`} /><span className="min-w-0 truncate">{part.label}</span><span className="ml-auto font-medium">{part.value.toLocaleString("en-IN")}</span></li>)}</ul>
  </div>;
}

const ARC = Math.PI * 80;
export function HalfGauge({ value, max, tone, caption }) {
  return <div className={`tone-${tone} relative m-auto w-full max-w-[290px] pt-3`}><svg viewBox="0 0 200 106" aria-hidden="true" className="block w-full">{[["stroke-muted", ARC], ["", ARC * Math.min(1, value / max)]].filter(([, length]) => length > 0).map(([style, length]) => <path key={style} d="M20 98A80 80 0 0 1 180 98" fill="none" strokeWidth="17" strokeLinecap="round" stroke={style ? undefined : "var(--tone)"} className={style} strokeDasharray={`${length} ${ARC * 2}`} />)}</svg>
    <p className="absolute inset-x-0 bottom-0 text-center"><span className="block text-[38px] font-medium leading-10 tracking-[-0.03em]">{value ?? "–"}</span><span className="text-[13px] text-muted-foreground">{caption}</span></p></div>;
}
