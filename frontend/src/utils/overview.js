import { checkCompanyEligibility } from "./eligibility.js";
import { applicationProgress } from "./applicationProgress.js";
import { profileChecklist } from "./studentExperience.js";
import { clock, dayKey, eventLabel, relativeDay } from "./support.js";

const HOUR = 3600000, DAY = 24 * HOUR;
export const IN_PROGRESS = ["APPLIED", "SHORTLISTED", "INTERVIEW"];
export const SELECTED = ["SELECTED", "OFFERED", "PLACED"];
export const plural = (count, word, many = `${word}s`) => `${count.toLocaleString("en-IN")} ${count === 1 ? word : many}`;
export const percent = (part, whole) => whole > 0 ? Math.round(part / whole * 1000) / 10 : 0;
export const sumCounts = (counts, statuses) => statuses.reduce((sum, status) => sum + (counts?.[status] || 0), 0);
export const initials = name => String(name || "").trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase() || "–";

export function isDriveOpen(company, now = Date.now()) {
  if (company?.drive?.status !== "PUBLISHED") return false;
  const deadline = company.registrationDeadline || company.drive.registrationDeadline;
  return !deadline || new Date(deadline).getTime() > now;
}
const deadlineOf = company => new Date(company.registrationDeadline || company.drive?.registrationDeadline || 8.64e15).getTime();
export const byDeadline = (a, b) => deadlineOf(a) - deadlineOf(b);

export function timeUntil(value, now = Date.now()) {
  if (!value) return "No deadline";
  const left = new Date(value).getTime() - now;
  if (!Number.isFinite(left)) return "No deadline";
  if (left <= 0) return "Closed";
  if (left < HOUR) return "in under an hour";
  if (left < 2 * DAY) return `in ${plural(Math.floor(left / HOUR), "hour")}`;
  return `in ${plural(Math.floor(left / DAY), "day")}`;
}
export function timeAgo(value, now = Date.now()) {
  const past = now - new Date(value).getTime();
  if (!Number.isFinite(past)) return "";
  if (past < 60000) return "now";
  if (past < HOUR) return `${Math.floor(past / 60000)}m`;
  if (past < DAY) return `${Math.floor(past / HOUR)}h`;
  if (past < 30 * DAY) return `${Math.floor(past / DAY)}d`;
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

const dayOf = value => new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
export function groupByDay(items, now = Date.now()) {
  const today = dayOf(now), yesterday = dayOf(now - DAY), groups = [];
  for (const item of items) {
    const date = dayOf(item.createdAt), day = date === today ? "Today" : date === yesterday ? "Yesterday" : date;
    if (groups.at(-1)?.day === day) groups.at(-1).items.push(item); else groups.push({ day, items: [item] });
  }
  return groups;
}

// One entry per role that states a cutoff, lowest first, so the student's CGPA splits the row in two.
export function cgpaStanding(companies, cgpa) {
  const roles = companies.flatMap(company => (company.roles || []).filter(role => role.isActive !== false && role.eligibility?.minCgpa > 0)
    .map(role => ({ id: String(role._id), company: company.companyName, role: role.title, cutoff: Number(role.eligibility.minCgpa) })))
    .sort((a, b) => a.cutoff - b.cutoff || a.company.localeCompare(b.company));
  const known = Number.isFinite(Number(cgpa)) && Number(cgpa) > 0;
  return { roles, cleared: known ? roles.filter(role => role.cutoff <= Number(cgpa)).length : 0, known };
}

export function studentOverview({ user, companies = [], applications = [], counts = {}, total = 0, now = Date.now() }) {
  const guest = Boolean(user?.isGuest);
  const appliedTo = new Set(applications.map(app => String(app.company?._id || app.company)));
  const open = companies.filter(company => isDriveOpen(company, now)).sort(byDeadline);
  const applied = open.filter(company => company.applied || appliedTo.has(String(company._id)));
  // Guests have no resume to upload, so the company page waives it for them; match that here.
  const guestCompany = company => ({ ...company, roles: (company.roles || []).map(role => ({ ...role, resumeRequired: false })) });
  const eligible = open.filter(company => !applied.includes(company) && (guest ? checkCompanyEligibility(user, guestCompany(company)).eligible : company.eligible));
  const checklist = profileChecklist(user || {});
  return { open, applied, eligible, checklist, ready: checklist.filter(item => item.complete).length,
    total, inProgress: sumCounts(counts, IN_PROGRESS), selected: sumCounts(counts, SELECTED),
    standing: cgpaStanding(companies, user?.cgpa) };
}

export function greeting(now = Date.now()) {
  const hour = Number(new Date(now).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }));
  return hour < 5 ? "Hello" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

// Which drives fit this student, by the first thing that rules each one out. Closed drives count too,
// so they are judged on their criteria alone.
const REASONS = [["CGPA", /cgpa/i], ["Backlogs", /backlog/i], ["Course or year", /course|branch|year/i]];
export function driveFit(user, companies = []) {
  const counts = { "You qualify": 0, CGPA: 0, Backlogs: 0, "Course or year": 0, Other: 0 };
  for (const company of companies) {
    const drive = { ...company.drive, status: "PUBLISHED", registrationDeadline: null };
    const results = (company.roles || []).filter(role => role.isActive !== false).map(role => checkCompanyEligibility(user, { drive, registrationDeadline: null, roles: [{ ...role, finalizedStages: [], resumeRequired: false }] }));
    if (!results.length) continue;
    counts[results.some(result => result.eligible) ? "You qualify" : REASONS.find(([, pattern]) => pattern.test(results[0].reason))?.[0] || "Other"] += 1;
  }
  return counts;
}

const nameOf = application => application.company?.companyName || "the company";

// The single most useful thing for this student right now, most urgent first.
export function studentNextStep({ user, overview, applications = [], events = [], queries = [], now = Date.now() }) {
  const guest = Boolean(user?.isGuest), today = dayKey(now);
  const offer = applications.find(app => app.offer?.status === "ISSUED");
  if (offer) return { id: "offer", label: "Offer waiting", title: `${nameOf(offer)} has made you an offer`, to: `/applications#application-${offer._id}`, action: "View offer", visual: "track", application: offer };
  const event = events.find(item => item.source === "EVENT" && new Date(item.endsAt || item.startsAt) > now), eventStep = event && { id: "event", label: `${eventLabel(event.type)} ${relativeDay(dayKey(event.startsAt), today).replace(/^T/, "t")}`, title: [event.company?.companyName, event.title].filter(Boolean).join(": "), detail: [clock(event.startsAt), event.venue].filter(Boolean).join(", "), to: `/calendar?day=${dayKey(event.startsAt)}`, action: "See details", visual: "countdown", until: event.startsAt };
  if (eventStep && new Date(event.startsAt) - now < 3 * DAY) return eventStep;
  const missing = overview.checklist.filter(item => !item.complete);
  if (missing.length && !guest) return { id: "profile", label: "Finish your profile", title: `Add your ${missing[0].label.replace(/^[A-Z](?![A-Z])/, letter => letter.toLowerCase())}`, to: "/profile", action: "Open profile", visual: "steps", done: overview.ready, total: overview.checklist.length };
  const answered = queries.find(query => query.status === "ANSWERED");
  if (answered) return { id: "query", label: "Reply received", title: answered.subject, to: `/queries?open=${answered._id}`, action: "Read the reply" };
  const drive = overview.eligible[0];
  if (drive) return { id: "drive", label: "Apply next", title: `Apply to ${drive.companyName}`, to: `/student/company/${drive._id}`, action: "View drive", visual: "countdown", until: drive.registrationDeadline };
  const active = applications.find(app => IN_PROGRESS.includes(app.status));
  if (active) return { id: "application", label: "In progress", title: `${nameOf(active)}: ${applicationProgress(active).name}`, to: `/applications#application-${active._id}`, action: "View application", visual: "track", application: active };
  if (eventStep) return eventStep;
  const won = applications.find(app => SELECTED.includes(app.status));
  if (won) return { id: "won", label: "Congratulations", title: `${won.offer?.status === "JOINED" ? "You’ve joined" : won.offer?.status === "ACCEPTED" ? "You’re going to" : "You were selected by"} ${nameOf(won)}`, to: `/applications#application-${won._id}`, action: "View application", visual: "track", application: won };
  if (overview.open.length) return { id: "open", label: "Open drives", title: `${plural(overview.open.length, "drive")} taking applications`, to: "/drives", action: "Browse drives" };
  return { id: "quiet", label: "All set", title: "You’re ready for the next drive", to: "/drives", action: "See past drives" };
}
// Insights are lists of [text, emphasised] parts, so pages never build HTML from data.
export function studentInsights({ user, overview, applications = [], now = Date.now() }) {
  const { eligible, open, checklist } = overview, cards = [];
  if (eligible.length) cards.push({ id: "eligible", title: "Drives for you", to: "/drives", parts: [[plural(eligible.length, "open drive"), true], [` ${eligible.length === 1 ? "matches" : "match"} your profile`],
    ...(eligible[0].registrationDeadline ? [[`. ${eligible.length === 1 ? "It closes" : "The first closes"} `], [timeUntil(eligible[0].registrationDeadline, now), true]] : [])] });
  const latest = applications.find(app => [...IN_PROGRESS, ...SELECTED].includes(app.status));
  if (latest) cards.push({ id: "application", title: "Latest application", to: "/applications", parts: [[latest.company?.companyName || "Your application", true], [" is at "], [applicationProgress(latest).name, true], [latest.status === "APPLIED" ? ". Nothing needed from you right now" : ""]] });
  const missing = checklist.filter(item => !item.complete);
  if (missing.length && !user?.isGuest) cards.push({ id: "profile", title: "Profile", to: "/profile", parts: [["Add your "], [missing[0].label.toLowerCase(), true], [missing.length > 1 ? ` and ${missing.length - 1} more to be ready to apply` : " to be ready to apply"]] });
  if (!cards.length) cards.push(open.length
    ? { id: "open", title: "Open drives", to: "/drives", parts: [[plural(open.length, "drive"), true], [` ${open.length === 1 ? "is" : "are"} taking applications. Check each role for its requirements`]] }
    : { id: "quiet", title: "Open drives", to: "/drives", parts: [["No drives are open", true], [" right now. New ones will appear here as soon as they’re published"]] });
  return cards;
}

export function adminInsights({ report, applications, companies = [], now = Date.now() }) {
  const cards = [], next = companies.filter(company => isDriveOpen(company, now) && company.registrationDeadline).sort(byDeadline)[0];
  const drafts = companies.filter(company => company.drive?.status === "DRAFT");
  if (applications?.requestCount) cards.push({ id: "requests", title: "Student requests", to: "/admin/companies", parts: [[plural(applications.requestCount, "application"), true], [` ${applications.requestCount === 1 ? "has a student request" : "have student requests"} waiting for a decision`]] });
  if (next) cards.push({ id: "closing", title: "Closing next", to: "/admin/companies", parts: [[next.companyName, true], [" stops taking applications "], [timeUntil(next.registrationDeadline, now), true], ...(next.applicationCount == null ? [] : [[`, with ${plural(next.applicationCount, "application")} so far`]])] });
  if (report?.students) cards.push({ id: "placed", title: "Placements", to: "/admin/reports", parts: [[`${report.placed.toLocaleString("en-IN")} of ${plural(report.students, "student")}`, true], [` ${report.placed === 1 ? "is" : "are"} placed so far`]] });
  if (drafts.length) cards.push({ id: "drafts", title: "Drafts", to: "/admin/companies", parts: [[plural(drafts.length, "draft drive"), true], [` ${drafts.length === 1 ? "is" : "are"} not visible to students yet`]] });
  if (!cards.length) cards.push({ id: "quiet", title: "All clear", to: "/admin/companies", parts: [["Nothing needs you", true], [" right now. Publish a drive to start collecting applications"]] });
  return cards.slice(0, 3);
}

// What is waiting on the placement team, most urgent first. Zeros stay, so the list is always the same.
export function adminTasks({ report, requestCount = 0, queries, companies = [], now = Date.now() }) {
  const soon = companies.filter(company => isDriveOpen(company, now) && company.registrationDeadline && new Date(company.registrationDeadline) - now < 2 * DAY).length;
  return [
    queries && { id: "queries", count: queries.counts?.OPEN || 0, title: "Queries to answer", tone: "coral", to: "/admin/queries" },
    requestCount != null && { id: "requests", count: requestCount, title: "Requests to review", tone: "violet", to: "/admin/companies" },
    { id: "soon", count: soon, title: "Drives closing in 48 hours", tone: "amber", to: "/admin/companies" },
    { id: "drafts", count: companies.filter(company => company.drive?.status === "DRAFT").length, title: "Drafts to publish", tone: "pink", to: "/admin/companies" },
    report && { id: "profiles", count: report.incompleteProfiles || 0, title: "Incomplete profiles", tone: "green", to: "/admin/reports" },
  ].filter(Boolean);
}
