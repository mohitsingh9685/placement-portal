import mongoose from "mongoose";
import StudentQuery, { queryStatuses } from "../models/StudentQuery.js";
import Admin from "../models/Admin.js";
import Drive from "../models/Drive.js";
import Notification from "../models/Notification.js";
import AuditLog from "../models/AuditLog.js";
import ApiError from "../utils/ApiError.js";
import { hasPermission } from "../config/permissions.js";
import { escapeRegex, pageMeta } from "../validators/listValidator.js";
import { studentsInBatch } from "./batchService.js";
import { notify } from "./notificationService.js";

export const MAX_ACTIVE_QUERIES = 10;
const MAX_ENTRIES = 200;
const active = ["OPEN", "ANSWERED"];
const staffOnly = ["NOTE", "ASSIGNED"];
const changed = () => new ApiError(409, "This query was just updated. Refresh to see the latest before trying again.");
const inTransaction = async work => { let result; await mongoose.connection.transaction(async session => { result = await work(session); }); return result; };

function present(query, staff) {
  const { entries = [], assigneeName, assignee, deletedAt: _deleted, ...rest } = query;
  const visible = staff ? entries : entries.filter(entry => !staffOnly.includes(entry.kind));
  return { ...rest, assigneeName: assignee ? assigneeName : "", ...(staff ? { assignee } : {}), editable: query.status === "OPEN" && !query.answeredAt,
    entries: visible.map(({ author: _author, authorModel, ...entry }) => ({ ...entry, from: authorModel === "Admin" ? "TEAM" : "STUDENT" })) };
}
const row = (query, staff) => { const { entries, ...rest } = present(query, staff); return { ...rest, replies: entries.filter(entry => !staffOnly.includes(entry.kind)).length, lastEntry: entries.at(-1) || null }; };
const withCompany = query => query.populate("company", "companyName");
const countBy = rows => Object.fromEntries(queryStatuses.map(status => [status, rows.find(item => item._id === status)?.count || 0]));

async function load(filter, session) {
  const query = await StudentQuery.findOne({ ...filter, deletedAt: null }).session(session);
  if (!query) throw new ApiError(404, "Query not found");
  return query;
}
function append(query, entry) {
  if (query.entries.length >= MAX_ENTRIES) throw new ApiError(409, "This conversation is full. Raise a new query to continue.");
  query.entries.push({ at: new Date(), ...entry });
}
// The revision in the filter makes two people acting at once impossible to miss.
async function save(query, session) {
  const revision = query.revision;
  query.revision = revision + 1;
  query.$where = { revision };
  try { await query.save({ session }); }
  catch (error) { if (error.name === "DocumentNotFoundError") throw changed(); throw error; }
}
async function checkCompany(id) {
  if (!id) return undefined;
  if (!await Drive.exists({ company: id, status: { $ne: "DRAFT" } })) throw new ApiError(400, "Choose a company from the list");
  return id;
}

// Students
export async function myQueries(student, { page, limit, status }) {
  const mine = { student: student._id, deletedAt: null };
  const filter = { ...mine, ...(status === "ACTIVE" ? { status: { $in: active } } : status === "CLOSED" ? { status: { $nin: active } } : {}) };
  const [items, total, counts] = await Promise.all([
    withCompany(StudentQuery.find(filter)).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    StudentQuery.countDocuments(filter),
    StudentQuery.aggregate([{ $match: { student: student._id, deletedAt: null } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);
  return { queries: items.map(item => row(item, false)), counts: countBy(counts), ...pageMeta(total, { page, limit }) };
}
export async function myQuery(student, id) {
  const query = await withCompany(StudentQuery.findOne({ _id: id, student: student._id, deletedAt: null })).lean();
  if (!query) throw new ApiError(404, "Query not found");
  return present(query, false);
}
export async function raiseQuery(student, input) {
  if (await StudentQuery.countDocuments({ student: student._id, deletedAt: null, status: { $in: active } }) >= MAX_ACTIVE_QUERIES) {
    throw new ApiError(409, `You already have ${MAX_ACTIVE_QUERIES} queries open. Wait for a reply or delete one first.`);
  }
  const query = await StudentQuery.create({ ...input, company: await checkCompany(input.company), student: student._id, studentName: student.name, studentEmail: student.email });
  return myQuery(student, query._id);
}
export async function editQuery(student, id, { revision, ...input }) {
  const query = await load({ _id: id, student: student._id });
  if (query.revision !== revision) throw changed();
  if (query.status !== "OPEN" || query.answeredAt) throw new ApiError(409, "The placement team has already replied, so this can’t be edited. Add a follow-up instead.");
  query.set({ ...input, ...("company" in input ? { company: await checkCompany(input.company) } : {}) });
  await save(query);
  return myQuery(student, id);
}
export async function deleteQuery(student, id) {
  await inTransaction(async session => {
    const result = await StudentQuery.updateOne({ _id: id, student: student._id, deletedAt: null }, { $set: { deletedAt: new Date() }, $inc: { revision: 1 } }, { session });
    if (!result.modifiedCount) throw new ApiError(404, "Query not found");
    await Notification.deleteMany({ recipient: student._id, query: id }, { session });
  });
}
export async function followUp(student, id, { revision, message }) {
  const query = await load({ _id: id, student: student._id });
  if (query.revision !== revision) throw changed();
  if (query.status === "REJECTED") throw new ApiError(409, "This query was declined. Raise a new one if you still need help.");
  append(query, { kind: "REPLY", author: student._id, authorModel: "Student", authorName: student.name, body: message });
  if (query.status !== "OPEN") query.waitingSince = new Date();
  query.status = "OPEN"; query.closedAt = undefined;
  await save(query);
  return myQuery(student, id);
}

// Placement team
export async function listQueries(admin, { page, limit, status, category, assignee, search, passingYear }) {
  const scope = { deletedAt: null, ...await studentsInBatch(passingYear) }, mine = { ...scope, assignee: admin._id, status: { $in: active } };
  const filter = { ...scope, ...(status ? { status } : {}), ...(category ? { category } : {}),
    ...(assignee === "ME" ? { assignee: admin._id } : assignee === "NONE" ? { assignee: null } : assignee ? { assignee } : {}),
    ...(search ? { $or: ["subject", "studentName", "studentEmail"].map(field => ({ [field]: { $regex: escapeRegex(search), $options: "i" } })) } : {}) };
  const [items, total, counts, assignedToMe, unassigned] = await Promise.all([
    withCompany(StudentQuery.find(filter)).sort(status === "OPEN" ? { waitingSince: 1, _id: 1 } : { updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    StudentQuery.countDocuments(filter),
    StudentQuery.aggregate([{ $match: scope }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    StudentQuery.countDocuments(mine),
    StudentQuery.countDocuments({ ...scope, assignee: null, status: "OPEN" }),
  ]);
  return { queries: items.map(item => row(item, true)), counts: countBy(counts), assignedToMe, unassigned, ...pageMeta(total, { page, limit }) };
}
export async function getQuery(id) {
  const query = await withCompany(StudentQuery.findOne({ _id: id, deletedAt: null })).populate("student", "course branch passingYear enrollmentNo contactNo").lean();
  if (!query) throw new ApiError(404, "Query not found");
  return present(query, true);
}
const outcomes = {
  REPLY: { status: "ANSWERED", kind: "REPLY", from: active, title: "The placement team replied", audit: "QUERY_ANSWERED" },
  RESOLVE: { status: "RESOLVED", kind: "RESOLVED", from: active, title: "Your query is solved", audit: "QUERY_RESOLVED" },
  REJECT: { status: "REJECTED", kind: "REJECTED", from: active, title: "Your query was declined", audit: "QUERY_REJECTED" },
  REOPEN: { status: "OPEN", kind: "REOPENED", from: ["RESOLVED", "REJECTED"], title: "Your query was reopened", audit: "QUERY_REOPENED" },
};
const audit = (admin, action, query, details, session) => AuditLog.create([{ actor: admin._id, actorModel: "Admin", action, target: String(query._id), details: { subject: query.subject, studentEmail: query.studentEmail, ...details } }], { session });

export async function respondToQuery(admin, id, { revision, action, message }) {
  await inTransaction(async session => {
    const query = await load({ _id: id }, session);
    if (query.revision !== revision) throw changed();
    const author = { author: admin._id, authorModel: "Admin", authorName: admin.name, body: message };
    if (action === "NOTE") { append(query, { kind: "NOTE", ...author }); return save(query, session); }
    const outcome = outcomes[action];
    if (!outcome.from.includes(query.status)) throw new ApiError(409, action === "REOPEN" ? "This query is already open." : "This query is closed. Reopen it to continue.");
    append(query, { kind: outcome.kind, ...author });
    query.status = outcome.status;
    if (action === "REOPEN") { query.waitingSince = new Date(); query.closedAt = undefined; }
    else { query.answeredAt ||= new Date(); if (action !== "REPLY") query.closedAt = new Date(); }
    // Whoever answers first owns the conversation until it is handed over.
    if (!query.assignee) { query.assignee = admin._id; query.assigneeName = admin.name; }
    await save(query, session);
    await notify({ key: `query:${query._id}:${query.revision}`, recipient: query.student, kind: "QUERY", query: query._id, title: outcome.title, message: `${query.subject}\n${message.length > 180 ? `${message.slice(0, 179)}…` : message}` }, session);
    await audit(admin, outcome.audit, query, {}, session);
  });
  return getQuery(id);
}
const handlers = { isActive: { $ne: false }, $or: [{ role: "super_admin" }, { role: "admin", permissions: "queries.manage" }] };
export const queryHandlers = async () => ({ admins: await Admin.find(handlers).select("name email role").sort({ name: 1, _id: 1 }).lean() });
export async function assignQuery(admin, id, { revision, assignee, note }) {
  await inTransaction(async session => {
    const query = await load({ _id: id }, session);
    if (query.revision !== revision) throw changed();
    if (!active.includes(query.status)) throw new ApiError(409, "This query is closed. Reopen it to assign it.");
    const next = assignee ? await Admin.findById(assignee).session(session) : null;
    if (assignee && !hasPermission(next, "queries.manage")) throw new ApiError(400, "This admin can’t handle queries. Choose someone else.");
    if (String(query.assignee || "") === String(next?._id || "")) throw new ApiError(400, next ? `${next.name} already has this query.` : "Nobody has this query yet.");
    query.assignee = next?._id || null; query.assigneeName = next?.name || "";
    append(query, { kind: "ASSIGNED", author: admin._id, authorModel: "Admin", authorName: admin.name, body: `${next ? `Assigned to ${next.name}` : "Removed the assignee"}${note ? `\n${note}` : ""}` });
    await save(query, session);
    await audit(admin, "QUERY_ASSIGNED", query, { assigneeName: next?.name || "" }, session);
  });
  return getQuery(id);
}
