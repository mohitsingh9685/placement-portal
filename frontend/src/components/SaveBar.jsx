// Stays at the bottom of the screen while editing, so Save is always in reach.
export default function SaveBar({ message, error, children }) {
  return <div className="sticky bottom-3 z-40 mt-1.5 shrink-0 lg:static flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-2 pl-4 max-lg:shadow-[0_8px_30px_rgb(0_0_0/0.10)]">
    <p role={error ? "alert" : "status"} className={`min-w-0 flex-1 basis-56 text-[14px] leading-5 ${error ? "text-destructive" : "text-muted-foreground"}`}>{message}</p>
    <div className="ml-auto flex gap-1.5">{children}</div>
  </div>;
}
