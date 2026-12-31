import { useId } from "react";
import { BRAND } from "../brand.js";
import { cn } from "@/lib/utils";

// One mint leaf that is also a "P". `name` adds the wordmark. Keep public/favicon.svg the same shape.
export default function Logo({ className = "h-[34px]", name = false, nameClassName }) {
  const gradient = useId();
  return <span role="img" aria-label={BRAND} className="inline-flex items-center gap-2">
    <svg viewBox="5 2 32 36" aria-hidden="true" className={cn("shrink-0", className)}>
      <defs><linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0"><stop stopColor="#047857" /><stop offset=".5" stopColor="#10b981" /><stop offset="1" stopColor="#6dfb8c" /></linearGradient></defs>
      <path fillRule="evenodd" fill={`url(#${gradient})`} d="M6 38V20C6 10.300 13.800 2.500 23.500 2.500H36V14c0 8.800-7.200 16-16 16h-6v8zM13.500 30C22 26 27.500 19 30 8.500 21 13.500 15.500 20.500 13.500 30z" />
    </svg>
    {name && <span aria-hidden="true" className={cn("text-[22px] font-medium leading-none tracking-[-0.035em]", nameClassName)}>{BRAND}</span>}
  </span>;
}
