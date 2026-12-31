import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import StudentBlock from "../models/StudentBlock.js";
import ParticipationRule from "../models/ParticipationRule.js";
import Student from "../models/Student.js";
import Application from "../models/Application.js";
import Company from "../models/Company.js";
import Drive from "../models/Drive.js";
import JobRole from "../models/JobRole.js";
import AuditLog from "../models/AuditLog.js";
import { yearFilter } from "./batchService.js";
import ApiError from "../utils/ApiError.js";
import { eligibilityChecks } from "./applicationService.js";
import { roundsFor } from "./publishingService.js";
import { notifyMany } from "./notificationService.js";
import { escapeRegex, pageMeta } from "../validators/listValidator.js";

const PASSED = ["SELECTED", "OFFERED", "PLACED"];
const PPT = { key: "ppt", name: "PPT" };
const isPpt = stage => stage.key === PPT.key || /^(ppt\b|pre[\s-]?placement talk)/i.test(stage.name.trim());
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
export const formatDay = date => date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

// ---- Rounds and misses ----
// Every company has a talk (PPT), then its own tests and interviews.
export function attendanceRounds(stages = []) {
  const rounds = stages.filter(stage => isPpt(stage) || ["ASSESSMENT", "INTERVIEW"].includes(stage.kind)).map(({ key, name }) => ({ key, name }));
  return stages.some(isPpt) ? rounds : [PPT, ...rounds];
}
// A student is only expected at rounds they were shortlisted for. Everyone who applied is expected at the talk.
export function reachedRound(application, round, stages = []) {
  const index = stages.findIndex(stage => stage.key === round);
  if (round === PPT.key && index < 0) return true;
  if (index < 0) return false;
  return isPpt(stages[index]) || PASSED.includes(application.status) || stages.findIndex(stage => stage.key === (application.currentStageKey || "applied")) >= index;
}
// Missing any part of one company is one miss. Excused rounds never count.
export function summariseMarks(marks, application, stages) {
  const absent = marks.filter(item => item.mark === "ABSENT" && reachedRound(application, item.round, stages));
  return { missed: absent.length > 0, missedAt: absent.length ? new Date(Math.min(...absent.map(item => +item.at))) : null,
    attended: !absent.length && marks.some(item => item.mark === "PRESENT") };
}
// Publishing or undoing a shortlist changes which rounds a student was expected at.
export async function refreshMisses(applications, driveId, roleId, session) {
  const records = await Attendance.find({ _id: { $in: applications.map(app => app._id) } }).session(session).lean();
  if (!records.length) return;
  const [drive, role] = [await Drive.findById(driveId).session(session).lean(), await JobRole.findById(roleId).session(session).lean()];
  const byId = new Map(applications.map(app => [String(app._id), app])), stages = roundsFor(drive, role);
  await Attendance.bulkWrite(records.map(record => ({ updateOne: { filter: { _id: record._id }, update: { $set: summariseMarks(record.marks, byId.get(String(record._id)), stages) } } })), { session });
}

// ---- Rules ----
export const defaultRules = { warnAt: 2, suggestAt: 3, drives: 5, revision: 0 };
export async function getRules(session = null) {
  const { warnAt, suggestAt, drives, revision } = { ...defaultRules, ...await ParticipationRule.findById("college").session(session).lean() };
  return { warnAt, suggestAt, drives, revision };
}
export async function updateRules({ revision, ...rules }, admin) {
  const changed = () => new ApiError(409, "These rules changed. Reload before saving.");
  await mongoose.connection.transaction(async session => {
    const before = await getRules(session);
    if (before.revision !== revision) throw changed();
    await ParticipationRule.updateOne({ _id: "college" }, { $set: { ...rules, revision: revision + 1 } }, { upsert: true, session });
    await AuditLog.create([{ actor: admin._id, actorModel: "Admin", action: "PARTICIPATION_RULES_UPDATED", target: "college", details: { before, after: rules } }], { session });
  });
  return getRules();
}

// ---- Blocks ----
const eligibilityFields = "name email profileCompleted cgpa activeBacklogs totalBacklogs course branch passingYear entryQualification tenthPercentage twelfthPercentage diplomaPercentage diplomaBranch diplomaCollege diplomaPassingYear";
const publishedOn = drive => drive.publishedAt || drive.createdAt || new Date(0);
// "The next 5 drives" means drives this student could have applied to, so a drive for another branch doesn't use up the block.
// `through` is the last drive the block covers: those drives stay closed to the student after the block is over.
export function blockState(block, student, drives, now = new Date()) {
  if (!block || block.liftedAt) return null;
  if (block.kind === "MANUAL") return { block, active: true };
  if (block.kind === "UNTIL") return now < block.until ? { block, active: true } : null;
  const counted = drives.filter(drive => drive.publishedAt > block.createdAt && drive.roles.some(role => eligibilityChecks(student, role.eligibility || {}).every(check => check.passed)));
  const left = Math.max(0, block.drives - counted.length);
  return { block, active: left > 0, left, through: left ? null : publishedOn(counted[block.drives - 1]) };
}
const latestBlocks = async (ids, session) => (await StudentBlock.aggregate([
  ...(ids ? [{ $match: { student: { $in: ids } } }] : []), { $sort: { student: 1, createdAt: -1 } }, { $group: { _id: "$student", block: { $first: "$$ROOT" } } },
]).session(session)).map(row => row.block);

// Only students whose latest block still matters are returned. `ids` null means everyone.
export async function blockStates(ids = null, session = null, now = new Date()) {
  const blocks = (await latestBlocks(ids, session)).filter(block => !block.liftedAt && (block.kind !== "UNTIL" || block.until > now)), counting = blocks.filter(block => block.kind === "DRIVES");
  if (!blocks.length) return new Map();
  let drives = [], students = new Map();
  if (counting.length) {
    drives = await Drive.find({ status: { $ne: "DRAFT" }, publishedAt: { $gt: new Date(Math.min(...counting.map(block => +block.createdAt))) } }).select("publishedAt").sort({ publishedAt: 1, _id: 1 }).session(session).lean();
    const roles = drives.length ? await JobRole.find({ drive: { $in: drives.map(drive => drive._id) } }).select("drive eligibility").session(session).lean() : [];
    drives = drives.map(drive => ({ ...drive, roles: roles.filter(role => String(role.drive) === String(drive._id)) }));
    students = new Map((await Student.find({ _id: { $in: counting.map(block => block.student) } }).select(eligibilityFields).session(session).lean()).map(student => [String(student._id), student]));
  }
  return new Map(blocks.map(block => [String(block.student), blockState(block, students.get(String(block.student)) || {}, drives, now)]).filter(([, state]) => state));
}
export const blockEnds = ({ block, left }) => block.kind === "MANUAL" ? "until the placement team unblocks you" : block.kind === "UNTIL" ? `until ${formatDay(block.until)}` : `for ${plural(left, "more drive")}`;
export function blockRestriction(state, drive) {
  if (!state) return "";
  if (state.active) return `You’re blocked from applying ${blockEnds(state)}. Reason: ${state.block.reason}`;
  return publishedOn(drive) <= state.through ? "This drive was part of your block, so you can’t apply to it." : "";
}
export const studentBlock = async (studentId, session = null) => (await blockStates([studentId], session)).get(String(studentId)) || null;

// Misses are counted afresh after each block, so nobody is blocked twice for the same absences.
export async function currentMisses(ids, session = null) {
  const [missed, blocks] = [await Attendance.find({ student: { $in: ids }, missed: true }).select("student missedAt").session(session).lean(), await latestBlocks(ids, session)];
  const since = new Map(blocks.map(block => [String(block.student), block.createdAt])), counts = new Map(ids.map(id => [String(id), 0]));
  for (const { student, missedAt } of missed) if (!since.has(String(student)) || missedAt > since.get(String(student))) counts.set(String(student), counts.get(String(student)) + 1);
  return counts;
}
const statusFor = (misses, blocked, rules) => blocked ? "BLOCKED" : misses >= rules.suggestAt ? "SUGGESTED" : misses >= rules.warnAt ? "WARNING" : "CLEAR";
const publicBlock = ({ block, left }) => ({ _id: block._id, reason: block.reason, kind: block.kind, until: block.until, drives: block.drives, left, createdAt: block.createdAt });

export async function blockStudents(admin, { students: values, reason, kind, drives, until }) {
  const ids = values.map(id => new mongoose.Types.ObjectId(id));
  let blocked = 0;
  await mongoose.connection.transaction(async session => {
    // The same lock an application takes, so nobody can apply while they are being blocked.
    await Student.updateMany({ _id: { $in: ids }, role: "student" }, { $inc: { applicationVersion: 1 } }, { session });
    const found = await Student.find({ _id: { $in: ids }, role: "student" }).select("email").session(session).lean();
    if (found.length !== ids.length) throw new ApiError(404, "A student was not found. Refresh and try again.");
    const states = await blockStates(ids, session), misses = await currentMisses(ids, session), list = found.filter(student => !states.get(String(student._id))?.active);
    if (!list.length) throw new ApiError(409, ids.length === 1 ? "This student is already blocked." : "These students are already blocked.");
    const createdAt = new Date(), blocks = await StudentBlock.insertMany(list.map(student => ({ student: student._id, reason, kind, drives, until, misses: misses.get(String(student._id)), by: admin._id, byName: admin.name, createdAt })), { session });
    await notifyMany(list.map(student => student._id), { key: `block:${blocks[0]._id}`, kind: "ATTENDANCE", title: "You can’t apply for now", message: `Blocked ${blockEnds({ block: { kind, until }, left: drives })}. Reason: ${reason}` }, session);
    await AuditLog.create([{ actor: admin._id, actorModel: "Admin", action: "STUDENTS_BLOCKED", target: String(list[0]._id), details: { count: list.length, studentEmail: list[0].email, students: list.map(student => student._id), reason, kind, drives, until } }], { session });
    blocked = list.length;
  });
  return { blocked, skipped: ids.length - blocked };
}
export async function unblockStudents(admin, { students: values, reason }) {
  const ids = values.map(id => new mongoose.Types.ObjectId(id));
  let unblocked = 0;
  await mongoose.connection.transaction(async session => {
    await Student.updateMany({ _id: { $in: ids }, role: "student" }, { $inc: { applicationVersion: 1 } }, { session });
    const active = [...await blockStates(ids, session)].filter(([, state]) => state.active).map(([, state]) => state.block);
    if (!active.length) throw new ApiError(409, ids.length === 1 ? "This student isn’t blocked." : "None of these students is blocked.");
    await StudentBlock.updateMany({ _id: { $in: active.map(block => block._id) } }, { $set: { liftedAt: new Date(), liftedBy: admin._id, liftedByName: admin.name, liftReason: reason } }, { session });
    await notifyMany(active.map(block => block.student), { key: `unblock:${active[0]._id}`, kind: "ATTENDANCE", title: "You can apply again", message: `The placement team unblocked you. ${reason}` }, session);
    const first = await Student.findById(active[0].student).select("email").session(session).lean();
    await AuditLog.create([{ actor: admin._id, actorModel: "Admin", action: "STUDENTS_UNBLOCKED", target: String(active[0].student), details: { count: active.length, studentEmail: first?.email, students: active.map(block => block.student), reason } }], { session });
    unblocked = active.length;
  });
  return { unblocked, skipped: ids.length - unblocked };
}

// ---- Status pages ----
export async function listStatus(query) {
  const [rules, states] = await Promise.all([getRules(), blockStates()]);
  const blocked = [...states].filter(([, state]) => state.active).map(([id]) => new mongoose.Types.ObjectId(id));
  const shown = field => ({ $cond: [{ $in: [{ $ifNull: [`$${field}`, ""] }, [""]] }, `$approval.${field}`, `$${field}`] });
  const count = condition => ({ $size: { $filter: { input: "$records", as: "record", cond: condition } } });
  const filter = { ...(query.branch ? { branch: { $regex: `^${escapeRegex(query.branch)}$`, $options: "i" } } : {}), ...yearFilter(query.passingYear) };
  const [result] = await Student.aggregate([
    { $match: { role: "student", ...filter } },
    { $project: { name: 1, email: 1, enrollmentNo: 1, course: 1, branch: 1, passingYear: 1 } },
    { $lookup: { from: "approvedstudents", localField: "email", foreignField: "email", pipeline: [{ $match: { role: "student" } }, { $project: { name: 1, enrollmentNo: 1, isActive: 1 } }], as: "approval" } },
    { $set: { approval: { $arrayElemAt: ["$approval", 0] } } },
    { $set: { name: shown("name"), enrollmentNo: shown("enrollmentNo"), disabled: { $or: [{ $eq: [{ $type: "$approval" }, "missing"] }, { $eq: ["$approval.isActive", false] }] } } },
    ...(query.search ? [{ $match: { $or: ["name", "email", "enrollmentNo"].map(key => ({ [key]: { $regex: escapeRegex(query.search), $options: "i" } })) } }] : []),
    { $lookup: { from: "attendances", localField: "_id", foreignField: "student", pipeline: [{ $project: { missed: 1, missedAt: 1, attended: 1 } }], as: "records" } },
    { $lookup: { from: "applications", localField: "_id", foreignField: "student", pipeline: [{ $count: "count" }], as: "applied" } },
    { $lookup: { from: "studentblocks", localField: "_id", foreignField: "student", pipeline: [{ $sort: { createdAt: -1 } }, { $limit: 1 }, { $project: { createdAt: 1 } }], as: "last" } },
    { $set: { applied: { $ifNull: [{ $arrayElemAt: ["$applied.count", 0] }, 0] }, attended: count("$$record.attended"), missed: count("$$record.missed"), since: { $ifNull: [{ $arrayElemAt: ["$last.createdAt", 0] }, new Date(0)] } } },
    { $set: { misses: count({ $and: ["$$record.missed", { $gt: ["$$record.missedAt", "$since"] }] }) } },
    { $set: { status: { $switch: { branches: [{ case: { $in: ["$_id", blocked] }, then: "BLOCKED" }, { case: { $gte: ["$misses", rules.suggestAt] }, then: "SUGGESTED" }, { case: { $gte: ["$misses", rules.warnAt] }, then: "WARNING" }], default: "CLEAR" } } } },
    { $set: { rank: { $indexOfArray: [["SUGGESTED", "BLOCKED", "WARNING", "CLEAR"], "$status"] } } },
    { $facet: {
      counts: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
      entries: [...(query.status ? [{ $match: { status: query.status } }] : []), { $sort: { rank: 1, misses: -1, missed: -1, name: 1, _id: 1 } }, { $skip: (query.page - 1) * query.limit }, { $limit: query.limit }, { $unset: ["records", "last", "approval", "since", "rank"] }],
    } },
  ]);
  const counts = Object.fromEntries(result.counts.map(row => [row._id, row.count])), all = result.counts.reduce((sum, row) => sum + row.count, 0);
  return { entries: result.entries.map(entry => ({ ...entry, block: states.get(String(entry._id))?.active ? publicBlock(states.get(String(entry._id))) : null })), counts, all, rules, ...pageMeta(query.status ? counts[query.status] || 0 : all, query) };
}

// One student's full record. Students see the same record without the names of the staff who made it.
export async function studentStatus(studentId, { staff = false } = {}) {
  const student = await Student.findOne({ _id: studentId, role: "student" }).select("name email enrollmentNo course branch passingYear").lean();
  if (!student) throw new ApiError(404, "Student not found");
  const [rules, state, misses, applications, records, blocks] = await Promise.all([getRules(), studentBlock(student._id), currentMisses([student._id]),
    Application.find({ student: student._id }).select("company drive role status currentStageKey currentStageName appliedAt createdAt snapshot.roleTitle").sort({ createdAt: -1, _id: -1 }).lean(),
    Attendance.find({ student: student._id }).lean(), StudentBlock.find({ student: student._id }).sort({ createdAt: -1 }).lean()]);
  const [companies, drives, roles] = await Promise.all([
    Company.find({ _id: { $in: applications.map(app => app.company) } }).select("companyName").lean(),
    Drive.find({ _id: { $in: applications.map(app => app.drive) } }).select("stages").lean(),
    JobRole.find({ _id: { $in: applications.map(app => app.role) } }).select("stages title").lean()]);
  const find = (rows, id) => rows.find(row => String(row._id) === String(id));
  const list = applications.map(app => {
    const record = find(records, app._id), role = find(roles, app.role), stages = roundsFor(find(drives, app.drive) || { stages: [] }, role) || [];
    return { _id: app._id, company: app.company, companyName: find(companies, app.company)?.companyName || "Company", role: app.snapshot?.roleTitle || role?.title || "", status: app.status, appliedAt: app.appliedAt || app.createdAt, missed: Boolean(record?.missed),
      rounds: attendanceRounds(stages).filter(round => reachedRound(app, round.key, stages)).map(round => {
        const mark = record?.marks.find(item => item.round === round.key);
        return { ...round, mark: mark?.mark || "", at: mark?.at, ...(staff ? { byName: mark?.byName } : {}) };
      }) };
  });
  const active = state?.active ? state : null, count = misses.get(String(student._id));
  return { ...(staff ? { student } : {}), rules: { warnAt: rules.warnAt, suggestAt: rules.suggestAt, drives: rules.drives }, status: statusFor(count, active, rules), misses: count,
    applied: list.length, attended: records.filter(record => record.attended).length, missed: records.filter(record => record.missed).length,
    block: active && publicBlock(active), companies: list,
    blocks: blocks.map(({ _id, reason, kind, drives, until, createdAt, liftedAt, liftReason, byName, liftedByName }) => ({ _id, reason, kind, drives, until, createdAt, liftedAt, liftReason, active: String(active?.block._id) === String(_id), ...(staff ? { byName, liftedByName } : {}) })) };
}
