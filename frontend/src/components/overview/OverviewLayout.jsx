import Navbar from "../Navbar.jsx";
import { cn } from "@/lib/utils";

// A row of headline numbers, then rows of charts that share the rest of the screen.
export default function OverviewLayout({ title, actions, children }) {
  return <div className="app-shell"><Navbar />
    <main className="w-full px-3 pb-4 sm:px-5 lg:pb-4">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2.5 py-2.5">
        <h1 className="text-[24px] font-normal leading-8 tracking-[-0.025em]">{title}</h1>
        {actions && <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full">{actions}</div>}
      </header>
      <div className="flex flex-col gap-3.5 lg:min-h-0 lg:flex-1">{children}</div>
    </main>
  </div>;
}
export const NumberRow = ({ children }) => <div className="grid shrink-0 grid-cols-2 gap-3.5 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">{children}</div>;
export const ChartRow = ({ className, children }) => <div className={cn("grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)]", className)}>{children}</div>;
