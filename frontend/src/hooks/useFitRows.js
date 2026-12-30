import { useState } from "react";

// How many list rows fit on this screen, so a laptop pages through a list instead of scrolling it.
// `used` is the height of everything else on the page. Phones scroll and get the plain default.
export default function useFitRows(row, used, fallback = 10) {
  const [rows] = useState(() => window.innerWidth >= 1024 && window.innerHeight >= 560 ? Math.max(4, Math.min(30, Math.floor((window.innerHeight - used) / row))) : fallback);
  return rows;
}
