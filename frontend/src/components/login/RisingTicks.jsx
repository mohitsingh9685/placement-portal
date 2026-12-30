import { cn } from "@/lib/utils";

const COUNT = 88;
// Decorative: a season gathering pace. The heights are not data.
const heightAt = share => 14 + 66 * share ** 1.5 + 11 * Math.sin(share * 21) * Math.sin(share * 9);

export default function RisingTicks({ className }) {
  return <div aria-hidden="true" className={cn("flex items-end justify-between", className)}>
    {Array.from({ length: COUNT }, (_, index) => <span key={index} className="grow-y w-px insight-mark" style={{ height: `${heightAt(index / COUNT)}%`, animationDelay: `${index * 6}ms` }} />)}
  </div>;
}
