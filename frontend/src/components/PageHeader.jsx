export default function PageHeader({ kicker, title, children }) {
  return <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5 pb-6 pt-8 sm:pb-7 sm:pt-12">
    <div className="min-w-0 max-w-full"><p className="min-h-5 text-[13px] leading-5">{kicker}</p><h1 className="mt-2 break-words text-[40px] font-normal leading-none tracking-[-0.035em] sm:text-[52px]">{title}</h1></div>
    {children && <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full">{children}</div>}
  </header>;
}
