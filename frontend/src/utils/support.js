import { yearOf } from "./batch.js";
// Queries, notices and the placement calendar. Every day here is a day in India, written YYYY-MM-DD.
const DAY = 86400000, zone = "Asia/Kolkata";

export const queryCategories = [["DRIVE", "Drive"], ["APPLICATION", "Application"], ["ATTENDANCE", "Attendance"], ["OFFER", "Offer"], ["PROFILE", "Profile"], ["TECHNICAL", "Technical"], ["OTHER", "Other"]];
export const categoryLabel = value => queryCategories.find(([key]) => key === value)?.[1] || "Other";
// The same status reads differently depending on whose turn it is.
const statuses = {
  OPEN: { student: "Waiting for a reply", staff: "Needs a reply" },
  ANSWERED: { student: "Reply received", staff: "Waiting for student" },
  RESOLVED: { student: "Solved", staff: "Solved" },
  REJECTED: { student: "Declined", staff: "Rejected" },
};
export const queryStatus = (status, staff = false) => statuses[status]?.[staff ? "staff" : "student"] || status;
export const queryClosed = query => ["RESOLVED", "REJECTED"].includes(query.status);
export const entryTitle = (entry, staff = false) => ({
  REPLY: entry.from === "TEAM" ? entry.authorName || "Placement team" : staff ? entry.authorName || "Student" : "You",
  RESOLVED: `${entry.authorName || "Placement team"} solved this`, REJECTED: `${entry.authorName || "Placement team"} ${staff ? "rejected" : "declined"} this`,
  REOPENED: `${entry.authorName || "Placement team"} reopened this`, NOTE: `Private note from ${entry.authorName || "an admin"}`, ASSIGNED: entry.authorName || "An admin",
})[entry.kind] || "Update";
export const queryReference = query => `#${String(query._id).slice(-6).toUpperCase()}`;

export const eventTypes = [["TEST", "Test"], ["INTERVIEW", "Interview"], ["TALK", "Talk"], ["OTHER", "Event"]];
export const eventLabel = type => type === "DEADLINE" ? "Deadline" : eventTypes.find(([key]) => key === type)?.[1] || "Event";

export const dayKey = value => new Date(value).toLocaleDateString("en-CA", { timeZone: zone });
export const dayStart = key => new Date(`${key}T00:00:00+05:30`);
export const addDays = (key, count) => new Date(Date.parse(`${key}T00:00:00Z`) + count * DAY).toISOString().slice(0, 10);
export const formatDay = (key, options) => new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", ...options });
export const clock = value => new Date(value).toLocaleTimeString("en-IN", { timeZone: zone, hour: "numeric", minute: "2-digit" });
export const daySpan = (from, count) => Array.from({ length: count }, (_, index) => addDays(from, index));
export function relativeDay(key, today) {
  if (key === today) return "Today";
  if (key === addDays(today, 1)) return "Tomorrow";
  return formatDay(key, { weekday: "short", day: "numeric", month: "short" });
}
export function itemsByDay(items) {
  const days = {};
  for (const item of items) (days[dayKey(item.startsAt)] ||= []).push(item);
  return days;
}
// Five whole weeks from the Monday on or before a day, so every cell on the calendar is useful.
export const weekStart = key => addDays(key, -((new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7));
export function monthSpan(days) {
  const first = days[0], last = days.at(-1), year = { month: "long", year: "numeric" };
  if (first.slice(0, 7) === last.slice(0, 7)) return formatDay(first, year);
  return `${formatDay(first, first.slice(0, 4) === last.slice(0, 4) ? { month: "long" } : year)} to ${formatDay(last, year)}`;
}
export const calendarRange = (from, count) => ({ from: dayStart(from).toISOString(), to: dayStart(addDays(from, count)).toISOString() });
// "New event" says less than the event's own name, which is the message's first line.
// `short` is the one line shown on the Overview: a new drive is known by its company.
export function updateText({ title, message = "" }) {
  const [first, ...rest] = message.split("\n"), named = ["New event", "New notice"].includes(title), company = title === "New placement drive" && message.split(" — ").length > 1 ? message.split(" — ")[0] : "";
  const text = named ? { title: first, body: rest.join(" ") } : { title, body: message.replace(/([.?!])?\n+/g, (_, end) => `${end || "."} `) };
  return { ...text, short: company ? `New drive: ${company}` : text.title };
}
export const everyone = { courses: [], branches: [], years: [] };
export const audienceOf = record => ({ courses: record?.audience?.courses || [], branches: record?.audience?.branches || [], years: record?.audience?.years || [] });
// Something new starts out for the batch on screen; the admin can still change it.
export const audienceFor = batch => ({ ...everyone, years: yearOf(batch) ? [Number(batch)] : [] });
export function audienceLabel(audience) {
  const parts = [...(audience?.courses || []), ...(audience?.branches || []), ...(audience?.years || []).map(year => `Class of ${year}`)];
  return parts.length ? parts.join(", ") : "All students";
}
