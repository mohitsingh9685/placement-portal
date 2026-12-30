import Navbar from "../Navbar.jsx";
import InsightStack from "./InsightStack.jsx";
import { Skeleton } from "../ui/skeleton.jsx";

// Hero, then a tight panel grid with a tall side column: shared by the student and admin overviews.
export default function OverviewLayout({ kicker, title = "Overview", insights, controls, side, children }) {
  return <div className="app-shell overflow-x-clip"><Navbar wide />
    <main className="mx-auto w-full max-w-[1680px] px-4 pb-8 sm:px-[30px]">
      <div className="relative flex flex-col gap-6 pt-6 lg:min-h-[248px] lg:flex-row lg:items-end lg:gap-0 lg:pt-3">
        <div className="lg:w-[41.2%] lg:pb-5">
          <p className="text-[13px]">{kicker}</p>
          <h1 className="mt-2 text-[44px] font-normal leading-none tracking-[-0.035em] sm:text-[58px]">{title}</h1>
        </div>
        <div className="lg:pt-0">{insights ? <InsightStack insights={insights} /> : <Skeleton className="h-[210px] w-full rounded-b-none rounded-t-xl sm:h-[248px] sm:w-[333px]" />}</div>
        {controls && <div className="relative z-40 flex flex-wrap gap-1.5 lg:absolute lg:bottom-5 lg:right-0">{controls}</div>}
      </div>
      <div className="relative z-30 mt-1.5 grid gap-1.5 lg:mt-0 xl:grid-cols-[minmax(0,1fr)_minmax(340px,31%)]">
        <div className="grid min-w-0 content-start gap-1.5">{children}</div>
        {side}
      </div>
    </main>
  </div>;
}
export const PanelRow = ({ children, wide = false }) => <div className={wide ? "grid gap-1.5 md:grid-cols-2" : "grid gap-1.5 sm:grid-cols-2 md:grid-cols-3"}>{children}</div>;
