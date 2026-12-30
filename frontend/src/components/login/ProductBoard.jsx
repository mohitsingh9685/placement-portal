import { useState } from "react";
import Panel from "../overview/Panel.jsx";
import CutoffScale from "../overview/CutoffScale.jsx";
import StageTrack from "../StageTrack.jsx";
import QueryStatus from "../queries/QueryStatus.jsx";
import FitList from "../FitList.jsx";
import { Calendar, Chat, FileText, GraduationCap } from "../icons.js";
import { dayKey, daySpan, formatDay } from "../../utils/support.js";
import { cn } from "@/lib/utils";

// What a student sees after signing in, drawn with the portal's own components and invented data.
// Phones show only the applications, so the whole page still fits one screen.
const stages = names => names.map(name => ({ key: name.toLowerCase(), name }));
const application = (company, role, note, names, at, status = "INTERVIEW") => ({ company, role, note, status, currentStageKey: names[at].toLowerCase(), snapshot: { recruitmentStages: stages(names) } });
const roundsOf = (test, interview) => [
  application("Northwind Systems", "Software Engineer", `Test on ${test}`, ["Applied", "Test", "Technical", "HR", "Offer"], 1),
  application("Halcyon Bank", "Data Analyst", `Interview on ${interview}`, ["Applied", "Shortlist", "Interview", "Offer"], 2),
  application("Orbit Mobility", "Product Intern", "Offer waiting for you", ["Applied", "Test", "Interview", "Offer"], 3, "SELECTED"),
  application("Papertrail", "Support Engineer", "Shortlist due this week", ["Applied", "Shortlist", "Case study", "Interview", "Offer"], 0, "APPLIED"),
];
const roles = [6, 6.5, 6.5, 7, 7, 7, 7.5, 7.5, 8, 8, 8.5, 9].map((cutoff, index) => ({ id: index, company: "Example", role: "Role", cutoff }));
const open = [["Lumen Retail", "Business Analyst", "7.0"], ["Tessellate", "Frontend Engineer", "7.5"], ["Fernhill Health", "Data Engineer", "8.0"], ["Kestrel Energy", "Graduate Trainee", "6.5"], ["Quarry Labs", "QA Engineer", "7.0"]];
// One entry per working day of the coming week.
const agenda = [[["Resume review", true]], [["Lumen closes"]], [["Aptitude test", true], ["Tessellate closes"]], [["Halcyon interview", true]], [["Fernhill closes"]], [["Alumni talk", true]]];
const facts = [["Report by", "9:30 am"], ["Bring", "College ID"], ["Length", "90 minutes"]];

const Bubble = ({ name, at, mine, children }) => <div className={cn("max-w-[88%] rounded-xl px-3.5 py-2", mine ? "ml-auto bg-muted" : "bg-brand/25 dark:bg-brand/15")}><p className="flex justify-between gap-6 text-[12px] leading-5"><span>{name}</span><span className="opacity-70">{at}</span></p><p className="text-[13px] leading-5">{children}</p></div>;

export default function ProductBoard() {
  const [today] = useState(() => dayKey(new Date())), week = daySpan(today, 7), working = week.filter(key => formatDay(key, { weekday: "short" }) !== "Sun");
  const test = working[2], away = week.indexOf(test), applications = roundsOf(formatDay(test, { weekday: "long" }), formatDay(working[3], { weekday: "long" }));
  return <section aria-label="Example of a student’s screen" className="min-w-0 lg:row-span-3 lg:grid lg:grid-rows-subgrid">
    <p className="sr-only">A sample student’s applications, next test, calendar, matching roles and a query answered by the placement office.</p>
    <div inert className="grid gap-1.5 lg:row-span-3 lg:grid-cols-12 lg:grid-rows-subgrid [&>*]:min-h-0 [&>*]:overflow-hidden">
      <Panel icon={FileText} title="Applications" action={<span className="text-[12px] leading-5 text-muted-foreground">Sample student</span>} className="lg:col-span-7 lg:p-4">
        <FitList className="mt-1 max-lg:[&>li:nth-child(n+4)]:hidden">{applications.map(item => <li key={item.company} className="border-t border-border py-2.5 first:border-t-0">
          <p className="mb-2 flex items-baseline justify-between gap-3"><span className="min-w-0 truncate text-[15px] leading-5">{item.company}<span className="text-[13px] text-muted-foreground"> · {item.role}</span></span><span className="shrink-0 text-[12px] leading-5">{item.note}</span></p>
          <StageTrack application={item} showNames="row" />
        </li>)}</FitList>
      </Panel>

      <section className="hidden flex-col rounded-xl bg-primary p-4 shadow-panel text-primary-foreground lg:col-span-5 lg:flex">
        <p className="flex items-center gap-2 text-[13px] leading-5"><Calendar weight="fill" className="h-4 w-4 text-brand dark:text-current" />Next test</p>
        <p className="mt-3 text-[24px] leading-7 tracking-[-0.025em]">Aptitude test</p>
        <p className="text-[13px] leading-5 opacity-70">Northwind Systems · Block C, Lab 3</p>
        <dl className="mt-3 border-t border-primary-foreground/15 text-[13px] leading-5">{facts.map(([name, value]) => <div key={name} className="flex justify-between border-b border-primary-foreground/15 py-1.5 last:[@media(max-height:720px)]:hidden"><dt className="opacity-70">{name}</dt><dd>{value}</dd></div>)}</dl>
        <div className="mt-auto flex items-end gap-3 pt-4"><span className="text-[64px] font-light leading-[0.74] tracking-[-0.06em]">{Number(test.slice(8))}</span><span className="text-[14px] leading-[18px]">{formatDay(test, { weekday: "long" })}<br />{formatDay(test, { month: "long" })}, 10 am</span></div>
        <div className="mt-4 flex h-6 items-end justify-between">{Array.from({ length: 56 }, (_, index) => <span key={index} className={cn("grow-y w-[2px]", index < away * 4 ? "h-full bg-brand dark:bg-brand-foreground" : "h-1/2 bg-current opacity-30")} style={{ animationDelay: `${index * 8}ms` }} />)}</div>
        <p className="mt-1.5 flex justify-between text-[12px] leading-4"><span>in {away} days</span><span className="opacity-70">2 weeks</span></p>
      </section>

      <div className="hidden rounded-xl bg-card lg:col-span-12 lg:grid lg:grid-cols-7">{week.map((key, index) => <div key={key} className="min-w-0 border-l border-border px-2 pb-2 pt-2.5 first:border-l-0">
        <p className="flex items-center justify-between px-1 text-[12px] leading-5"><span className="text-muted-foreground">{index ? formatDay(key, { weekday: "short" }) : "Today"}</span><span className={cn("grid h-6 min-w-6 place-items-center rounded-md text-[14px]", !index && "bg-primary text-primary-foreground")}>{Number(key.slice(8))}</span></p>
        <div className="mt-1.5 h-[46px] space-y-0.5">{(agenda[working.indexOf(key)] || []).map(([title, event]) => <p key={title} className={cn("truncate rounded px-1.5 text-[11px] leading-[22px]", event ? "bg-brand text-brand-foreground" : "bg-muted")}>{title}</p>)}</div>
      </div>)}</div>

      <Panel icon={GraduationCap} title="Roles you qualify for" note="10 of 12" className="hidden lg:col-span-5 lg:flex lg:p-4">
        <CutoffScale roles={roles} cgpa={8.2} compact />
        <FitList className="mt-1">{open.map(([company, role, cutoff]) => <li key={company} className="flex justify-between gap-3 border-t border-border py-2 text-[13px] leading-5 first:border-t-0"><span className="min-w-0 truncate">{company}<span className="text-muted-foreground"> · {role}</span></span><span className="shrink-0 text-muted-foreground">CGPA {cutoff}</span></li>)}</FitList>
      </Panel>

      <Panel icon={Chat} title="Query" note="My 12th percentage is wrong" action={<QueryStatus status="RESOLVED" />} className="hidden lg:col-span-7 lg:flex lg:p-4">
        <div className="mt-2 flex flex-1 flex-col justify-between gap-1.5">
          <Bubble mine name="You" at="9:12 am">It shows 75% but my marksheet says 78.4%. Can you correct it?</Bubble>
          <Bubble name="Placement office" at="9:40 am">Yes. Send a link to the scanned marksheet and we’ll update it today.</Bubble>
          <Bubble mine name="You" at="9:46 am">Here it is. The total is on page two.</Bubble>
          <Bubble name="Placement office" at="10:05 am">Corrected. Your profile now shows 78.4%.</Bubble>
        </div>
      </Panel>
    </div>
  </section>;
}
