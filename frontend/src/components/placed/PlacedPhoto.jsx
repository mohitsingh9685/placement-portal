import { useState } from "react";
import { cn } from "@/lib/utils";
import { initials } from "../../utils/overview.js";
import { squarePhoto, toneFor } from "../../utils/placed.js";

// A square photo, or coloured initials when there is none or it fails to load.
export default function PlacedPhoto({ name, src, size, className }) {
  const [broken, setBroken] = useState(""), url = squarePhoto(src, size);
  return url && url !== broken ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(url)} className={cn("shrink-0 bg-muted object-cover", className)} />
    : <span aria-hidden="true" className={cn(`tone-${toneFor(name)} tone-tint flex shrink-0 items-center justify-center font-medium`, className)}>{initials(name)}</span>;
}
