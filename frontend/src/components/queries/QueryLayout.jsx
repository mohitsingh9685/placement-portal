import Navbar from "../Navbar.jsx";
import Pagination from "../Pagination.jsx";
import QueryList from "./QueryList.jsx";
import { ArrowLeft } from "../icons.js";
import { page as pageLayout } from "../styles.js";
import { cn } from "@/lib/utils";

// List on the left, conversation on the right. Phones show one at a time.
export default function QueryLayout({ header, filters, list, staff, selected, opened, onSelect, onBack, page, onPage, now, empty, children }) {
  const data = list.data || list.last, waiting = !data && list.loading;
  return <div className="app-shell"><Navbar />
    <main className={pageLayout}>
      {header}
      <div className="fill-cols grid grid-cols-1 gap-1.5 lg:grid-cols-[minmax(320px,34%)_minmax(0,1fr)]">
        <section aria-label="Queries" className={cn("fill-stack rounded-xl bg-card", opened && "max-lg:hidden")}>
          {filters}
          {list.error && <p role="alert" className="px-4 py-2.5 text-[13px] text-destructive">{list.error} <button type="button" onClick={list.refresh} className="underline">Try again</button></p>}
          <div className="fill" aria-busy={list.loading}>{!waiting && data && !data.queries.length ? <p className="px-4 py-8 text-[13px] leading-5 text-muted-foreground">{empty}</p> : <QueryList queries={data?.queries || []} loading={waiting} staff={staff} selected={selected} onSelect={onSelect} now={now} />}</div>
          {(data?.pages || 1) > 1 && <div className="shrink-0 border-t border-border px-4 pb-2"><Pagination compact data={data} page={page} onPage={onPage} loading={list.loading} label="queries" /></div>}
        </section>
        <section aria-label="Selected query" className={cn("fill-stack rounded-xl bg-card", !opened && "max-lg:hidden")}>
          <button type="button" onClick={onBack} className="flex items-center gap-2 px-4 pt-3 text-[13px] lg:hidden"><ArrowLeft weight="bold" className="h-3.5 w-3.5" />All queries</button>
          {children}
        </section>
      </div>
    </main>
  </div>;
}
