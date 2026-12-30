import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Lightning } from "../icons.js";
import { cn } from "@/lib/utils";

const fades = ["", "opacity-55", "opacity-35"];
const depths = [
  "z-30",
  "z-20 translate-x-[8%] -translate-y-3 scale-[.96] sm:translate-x-[36%] sm:translate-y-[14px] sm:rotate-[3deg] sm:scale-[.97]",
  "z-10 translate-x-[15%] -translate-y-6 scale-[.92] sm:translate-x-[70%] sm:translate-y-[70px] sm:rotate-[4deg] sm:scale-[.92]",
];

export default function InsightStack({ insights }) {
  const [front, setFront] = useState(0);
  const count = insights.length, current = front % count;
  return <div className="relative w-full sm:w-[333px]">
    <ul className="relative h-[210px] sm:h-[248px] sm:[clip-path:inset(-40px_-420px_0_-20px)]">
      {insights.map((card, index) => {
        const depth = (index - current + count) % count;
        return <li key={card.id} className={cn("absolute inset-0 origin-bottom rounded-xl bg-background transition-all duration-500 ease-out", depths[depth])}>
          <article className={cn("insight-surface flex h-full flex-col rounded-xl p-6 text-brand-foreground transition-opacity duration-500", fades[depth])}>
            <div className="flex items-center gap-2 text-[14px]"><Lightning weight="fill" aria-hidden="true" className="h-3.5 w-3.5" />{card.title}<ArrowUpRight weight="bold" aria-hidden="true" className="ml-auto h-3.5 w-3.5" /></div>
            <p className="mt-6 text-[22px] font-light leading-[1.38] tracking-[-0.01em] sm:mt-11">{card.parts.map(([part, strong], at) => strong ? <strong key={at} className="font-medium">{part}</strong> : part)}</p>
          </article>
          {depth === 0
            ? <Link to={card.to} aria-label={`Open: ${card.title}`} className="absolute inset-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
            : <button type="button" tabIndex={-1} aria-label={`Show insight: ${card.title}`} onClick={() => setFront(index)} className="absolute inset-0 rounded-xl" />}
        </li>;
      })}
    </ul>
    {count > 1 && <div className="absolute bottom-1 right-6 z-30 flex items-center gap-1 text-brand-foreground lg:-left-14 lg:bottom-6 lg:right-auto lg:text-foreground">{insights.map((card, index) => <button key={card.id} type="button" onClick={() => setFront(index)} aria-label={`Insight ${index + 1} of ${count}: ${card.title}`} aria-pressed={index === current} className="py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"><span className={cn("block h-[3px] rounded-full transition-all", index === current ? "w-6 bg-current opacity-60" : "w-1.5 bg-current opacity-25")} /></button>)}</div>}
  </div>;
}
