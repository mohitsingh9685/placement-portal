export default function SessionStatus() {
  return <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background px-4 text-foreground" role="status" aria-label="Loading Placement Portal">
    <span aria-hidden="true" className="h-9 w-9 animate-spin rounded-full border-2 border-border border-t-brand motion-reduce:animate-none" />
    <p className="text-lg font-medium tracking-tight">Placement Portal</p>
    <span className="sr-only">Loading…</span>
  </main>;
}
