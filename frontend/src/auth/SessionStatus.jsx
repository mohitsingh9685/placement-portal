import Logo from "../components/Logo.jsx";
import { BRAND } from "../brand.js";

export default function SessionStatus() {
  return <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background px-4 text-foreground" role="status" aria-label={`Loading ${BRAND}`}>
    <Logo name className="h-10 animate-pulse motion-reduce:animate-none" nameClassName="text-[26px]" />
    <span className="sr-only">Loading…</span>
  </main>;
}
