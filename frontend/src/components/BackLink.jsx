import { Link } from "react-router-dom";
import { ArrowLeft } from "./icons.js";
import { focusRing } from "./styles.js";
import { cn } from "@/lib/utils";

export default function BackLink({ to, onClick, children }) {
  return <Link to={to} onClick={onClick} className={cn("mt-2 inline-flex shrink-0 self-start items-center gap-2 rounded text-[13px] leading-5 hover:underline", focusRing)}><ArrowLeft weight="bold" className="h-3.5 w-3.5" />{children}</Link>;
}
