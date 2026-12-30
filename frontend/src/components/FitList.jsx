import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

// A list that shows only the rows that fit its panel whole, so a dashboard never cuts a row
// or scrolls. The rest are one click away on the panel's own page. Phones show the first five.
export default function FitList({ className, children, ...props }) {
  const list = useRef(null);
  useLayoutEffect(() => {
    const node = list.current;
    // CSS wraps rows that don't fit into a clipped second column; hide them from the keyboard too.
    const settle = () => {
      const rows = [...node.children], left = rows[0]?.offsetLeft;
      node.style.rowGap = "";
      const out = rows.map(row => row.offsetLeft > left + 8), more = out.includes(true);
      rows.forEach((row, index) => { row.style.visibility = out[index] ? "hidden" : ""; });
      // A full list spreads over the leftover strip; a short one opens its spacing, up to a point.
      node.style.justifyContent = more ? "space-between" : "";
      if (more || rows.length < 4 || getComputedStyle(node).display !== "flex") return;
      const used = rows.reduce((sum, row) => sum + row.offsetHeight, 0);
      node.style.rowGap = `${Math.max(0, Math.floor(Math.min((node.clientHeight - used) / rows.length, used / rows.length * 0.5)))}px`;
    };
    const observer = new ResizeObserver(settle);
    settle(); observer.observe(node);
    return () => observer.disconnect();
  });
  return <ul ref={list} className={cn("fit-list -mx-2 px-2 max-lg:[&>li:nth-child(n+6)]:hidden", className)} {...props}>{children}</ul>;
}
