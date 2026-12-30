// One line: title, what's in it, then the page's actions.
export default function PageHeader({ kicker, title, children }) {
  return <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2.5 py-2.5">
    <div className="flex min-w-0 max-w-full flex-wrap items-baseline gap-x-3"><h1 className="break-words text-[22px] font-normal leading-8 tracking-[-0.025em]">{title}</h1>{kicker && <p className="text-[13px] leading-5 text-muted-foreground">{kicker}</p>}</div>
    {children && <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full">{children}</div>}
  </header>;
}
