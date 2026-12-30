import { BRAND } from "../brand.js";
import { cn } from "@/lib/utils";

// A "P" whose bowl is a mint leaf. `name` adds the wordmark; `onBrand` swaps the colours for green surfaces.
export default function Logo({ className = "h-[34px]", name = false, nameClassName, onBrand = false }) {
  return <span role="img" aria-label={BRAND} className="inline-flex items-center gap-2.5">
    <svg viewBox="0 0 34 34" aria-hidden="true" className={cn("shrink-0", className)}>
      <rect width="34" height="34" rx="10" className={onBrand ? "insight-mark" : "fill-brand"} />
      <path d="M9 8h4v18.5H9zM14.8 20v-5A7 7 0 0 1 21.8 8h4.7v5a7 7 0 0 1-7 7z" className={onBrand ? "fill-brand dark:fill-brand-foreground" : "fill-brand-foreground"} />
    </svg>
    {name && <span aria-hidden="true" className={cn("text-[21px] leading-none tracking-[-0.035em]", nameClassName)}>{BRAND}</span>}
  </span>;
}
