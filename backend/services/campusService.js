import mongoose from "mongoose";
import Application from "../models/Application.js";
import AuditLog from "../models/AuditLog.js";
import Company from "../models/Company.js";
import Drive from "../models/Drive.js";
import JobRole from "../models/JobRole.js";
import Notice from "../models/Notice.js";
import Notification from "../models/Notification.js";
import PlacementEvent from "../models/PlacementEvent.js";
import ApiError from "../utils/ApiError.js";
import { pageMeta } from "../validators/listValidator.js";
import { audienceFilter } from "./audienceService.js";
import { rolesForBatch, studentsInBatch } from "./batchService.js";
import { notify, notifyMany } from "./notificationService.js";

const changed = what => new ApiError(409, `This ${what} was changed by someone else. Refresh before saving.`);
const inTransaction = async work => { let result; await mongoose.connection.transaction(async session => { result = await work(session); }); return result; };
const audit = (admin, action, target, title, session) => AuditLog.create([{ actor: admin._id, actorModel: "Admin", action, target: String(target), details: { title } }], { session });
const short = text => text.length > 200 ? `${text.slice(0, 199)}…` : text;

// What was sent to everyone belongs to every batch.
const forBatch = batch => batch === "" ? {} : { $or: [{ "audience.years.0": { $exists: false } }, ...(batch === "none" ? [] : [{ "audience.years": batch }])] };

// Notices
const current = () => ({ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] });
const listNotices = async (filter, { page, limit }, hidden = "") => {
  const [notices, total] = await Promise.all([Notice.find(filter).sort({ pinned: -1, createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).select(hidden).lean(), Notice.countDocuments(filter)]);
  return { notices, ...pageMeta(total, { page, limit }) };
};
export const studentNotices = (student, query) => listNotices({ $and: [current(), audienceFilter(student)] }, query, "-createdBy -audience -revision");
export const adminNotices = ({ passingYear, ...query }) => listNotices(forBatch(passingYear), query);
const noticeAlert = notice => ({ title: "New notice", message: `${notice.title}\n${short(notice.body)}`, audience: notice.audience, expiresAt: notice.expiresAt });
export const createNotice = (admin, input) => inTransaction(async session => {
  const [notice] = await Notice.create([{ ...input, createdBy: admin._id, authorName: admin.name }], { session });
  await notify({ key: `notice:${notice._id}`, kind: "NOTICE", notice: notice._id, ...noticeAlert(notice) }, session);
  await audit(admin, "NOTICE_POSTED", notice._id, notice.title, session);
  return notice;
});
export const updateNotice = (admin, id, { revision, ...input }) => inTransaction(async session => {
  const notice = await Notice.findOneAndUpdate({ _id: id, revision }, { $set: { ...input, expiresAt: input.expiresAt || null, link: input.link || "" }, $inc: { revision: 1 } }, { returnDocument: "after", session });
  if (!notice) throw await Notice.exists({ _id: id }).session(session) ? changed("notice") : new ApiError(404, "Notice not found");
  // The alert follows the notice, so students never read an outdated version.
  await Notification.updateMany({ notice: id }, { $set: noticeAlert(notice) }, { session });
  await audit(admin, "NOTICE_UPDATED", id, notice.title, session);
  return notice;
});
export const deleteNotice = (admin, id) => inTransaction(async session => {
  const notice = await Notice.findByIdAndDelete(id, { session });
  if (!notice) throw new ApiError(404, "Notice not found");
  await Notification.deleteMany({ notice: id }, { session });
  await audit(admin, "NOTICE_DELETED", id, notice.title, session);
});

// Events
const ended = ["REJECTED", "WITHDRAWN"];
const when = value => value.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
async function announce(event, title, session) {
  const companyName = event.company ? (await Company.findById(event.company).select("companyName").session(session).lean())?.companyName : "";
  const alert = { kind: "EVENT", event: event._id, title, message: `${[companyName, event.title].filter(Boolean).join(": ")}\n${[`${when(event.startsAt)} IST`, event.venue].filter(Boolean).join(" · ")}`, expiresAt: event.endsAt || new Date(event.startsAt.getTime() + 86400000) };
  const key = `event:${event._id}:${event.revision}`;
  if (!event.applicantsOnly) return notify({ key, audience: event.audience, ...alert }, session);
  const students = await Application.distinct("student", { company: event.company, status: { $nin: ended } }).session(session);
  return notifyMany(students, { key, ...alert }, session);
}
async function checkCompany(id) {
  if (id && !await Company.exists({ _id: id })) throw new ApiError(400, "Choose a company from the list");
}
export async function createEvent(admin, input) {
  await checkCompany(input.company);
  return inTransaction(async session => {
    const [event] = await PlacementEvent.create([{ ...input, createdBy: admin._id, authorName: admin.name }], { session });
    if (event.startsAt > new Date()) await announce(event, "New event", session);
    await audit(admin, "EVENT_ADDED", event._id, event.title, session);
    return event;
  });
}
const announced = ["title", "type", "startsAt", "endsAt", "venue", "link", "company", "applicantsOnly", "audience"];
const facts = event => JSON.stringify(announced.map(field => { const value = event[field]; return field === "audience" ? ["courses", "branches", "years"].map(key => [...(value?.[key] || [])].sort()) : value instanceof Date ? value.toISOString() : String(value || ""); }));
export async function updateEvent(admin, id, { revision, ...input }) {
  await checkCompany(input.company);
  return inTransaction(async session => {
    const event = await PlacementEvent.findById(id).session(session);
    if (!event) throw new ApiError(404, "Event not found");
    if (event.revision !== revision) throw changed("event");
    const before = facts(event);
    event.set({ endsAt: undefined, venue: "", link: "", details: "", company: undefined, ...input, revision: revision + 1 });
    event.$where = { revision };
    try { await event.save({ session }); } catch (error) { if (error.name === "DocumentNotFoundError") throw changed("event"); throw error; }
    if (facts(event) !== before) {
      await Notification.deleteMany({ event: id }, { session });
      if (event.startsAt > new Date()) await announce(event, "Event updated", session);
    }
    await audit(admin, "EVENT_UPDATED", id, event.title, session);
    return event;
  });
}
export const deleteEvent = (admin, id) => inTransaction(async session => {
  const event = await PlacementEvent.findByIdAndDelete(id, { session });
  if (!event) throw new ApiError(404, "Event not found");
  await Notification.deleteMany({ event: id }, { session });
  event.revision += 1;
  if (event.startsAt > new Date()) await announce(event, "Event cancelled", session);
  await audit(admin, "EVENT_DELETED", id, event.title, session);
});

const eventItem = (event, staff) => ({ id: String(event._id), source: "EVENT", type: event.type, title: event.title, startsAt: event.startsAt, endsAt: event.endsAt, venue: event.venue || "", link: event.link || "", details: event.details || "", company: event.company || null, applicantsOnly: event.applicantsOnly,
  ...(staff ? { audience: event.audience, authorName: event.authorName, revision: event.revision } : {}) });
const deadlineItem = (drive, extra) => ({ id: `deadline-${drive._id}`, source: "DRIVE", type: "DEADLINE", title: "Applications close", startsAt: drive.registrationDeadline, company: drive.company, ...extra });
const inOrder = items => items.sort((a, b) => a.startsAt - b.startsAt || a.title.localeCompare(b.title));
const events = (filter, { from, to }) => PlacementEvent.find({ $and: [{ startsAt: { $gte: from, $lt: to } }, filter] }).sort({ startsAt: 1 }).limit(500).populate("company", "companyName").lean();
const deadlines = (filter, { from, to }) => Drive.find({ ...filter, registrationDeadline: { $gte: from, $lt: to } }).select("company registrationDeadline status").sort({ registrationDeadline: 1 }).limit(500).populate("company", "companyName").lean()
  .then(drives => drives.filter(drive => drive.company)); // a drive outlives its deleted company; it has nothing to show

export async function studentCalendar(student, range) {
  const applications = await Application.find({ student: student._id }).select("company drive status").lean();
  const companies = applications.filter(app => !ended.includes(app.status)).map(app => app.company), applied = new Set(applications.map(app => String(app.drive)));
  const [planned, drives] = await Promise.all([
    events({ $or: [{ applicantsOnly: true, company: { $in: companies } }, { applicantsOnly: { $ne: true }, ...audienceFilter(student) }] }, range),
    deadlines({ status: "PUBLISHED" }, range),
  ]);
  return { items: inOrder([...planned.map(event => eventItem(event, false)), ...drives.map(drive => deadlineItem(drive, { applied: applied.has(String(drive._id)) }))]), from: range.from, to: range.to };
}
export async function adminCalendar(range) {
  const { passingYear } = range, one = passingYear !== "";
  const [companies, open] = one ? await Promise.all([studentsInBatch(passingYear).then(students => Application.distinct("company", students)), JobRole.distinct("drive", { isActive: { $ne: false }, ...rolesForBatch(passingYear) })]) : [];
  const [planned, drives] = await Promise.all([events(one ? { $or: [{ applicantsOnly: true, company: { $in: companies } }, { applicantsOnly: { $ne: true }, ...forBatch(passingYear) }] } : {}, range), deadlines({ status: { $ne: "CLOSED" }, ...(one ? { _id: { $in: open } } : {}) }, range)]); // a closed drive no longer has a deadline to wait for
  return { items: inOrder([...planned.map(event => eventItem(event, true)), ...drives.map(drive => deadlineItem(drive, { status: drive.status }))]), from: range.from, to: range.to };
}
