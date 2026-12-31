import EmailMessage from "../models/EmailMessage.js";
import Student from "../models/Student.js";
import Company from "../models/Company.js";
import { emailConfig } from "../config/email.js";

const MINUTE = 60000, HOUR = 60 * MINUTE;
const topics = { QUERY: "queries" };
const emailId = notificationId => `n:${notificationId}`;
const firstLine = text => text.split("\n")[0];
// Where the button in each email leads.
function linkFor(item) {
  if (item.kind === "ATTENDANCE") return { label: "See your status", path: "/status" };
  if (item.query) return { label: "Open your query", path: `/queries?open=${item.query}` };
  if (item.application) return { label: "Open your application", path: `/applications#application-${item.application}` };
  if (item.notice || item.event) return { label: "Open the calendar", path: "/calendar" };
  return { label: "Open Placemint", path: "/notifications" };
}

// Personal updates, queued in the same transaction as the change they describe: both are saved, or neither is.
// Updates for everyone wait for the daily email instead.
export async function queueEmails(notifications, session = null) {
  const { enabled, onlyTo } = emailConfig();
  let list = notifications.filter(item => item.recipient);
  if (!enabled || !list.length) return;
  if (onlyTo) {
    const allowed = new Set((await Student.find({ _id: { $in: list.map(item => item.recipient) }, email: { $in: [...onlyTo] } }).select("_id").session(session).lean()).map(student => String(student._id)));
    list = list.filter(item => allowed.has(String(item.recipient)));
    if (!list.length) return;
  }
  const companies = await Company.find({ _id: { $in: list.map(item => item.company).filter(Boolean) } }).select("companyName").session(session).lean(), names = new Map(companies.map(company => [String(company._id), company.companyName]));
  // Someone with several applications must see at once which one changed.
  const heading = item => names.has(String(item.company)) ? `${names.get(String(item.company))}: ${item.title}` : item.title;
  const now = Date.now();
  await EmailMessage.bulkWrite(list.map(item => ({ updateOne: { filter: { _id: emailId(item._id) }, update: { $setOnInsert: {
    student: item.recipient, topic: topics[item.kind] || "applications", priority: 0, state: "PENDING", attempts: 0, createdAt: new Date(now),
    // Results and attendance wait five minutes, so one that is undone straight away is never emailed.
    nextAttemptAt: new Date(now + (["RESULT", "ATTENDANCE"].includes(item.kind) ? 5 * MINUTE : 0)), giveUpAt: new Date(now + 72 * HOUR),
    content: { subject: ["QUERY", "EVENT"].includes(item.kind) ? `${item.title}: ${firstLine(item.message)}` : heading(item), heading: heading(item), message: item.message, link: linkFor(item) },
  } }, upsert: true } })), { session, ordered: true });
}

// Takes back emails that have not gone out. Returns the notifications that were already emailed.
export async function withdrawEmails(notificationIds, session = null) {
  if (!emailConfig().enabled || !notificationIds.length) return notificationIds;
  const ids = notificationIds.map(emailId);
  await EmailMessage.deleteMany({ _id: { $in: ids }, state: "PENDING" }).session(session);
  const kept = new Set((await EmailMessage.find({ _id: { $in: ids }, state: { $in: ["SENT", "SENDING"] } }).select("_id").session(session).lean()).map(item => item._id));
  return notificationIds.filter(id => kept.has(emailId(id)));
}
