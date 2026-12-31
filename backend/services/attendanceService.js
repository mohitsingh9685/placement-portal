import mongoose from "mongoose";
import Attendance, { attendanceMarks } from "../models/Attendance.js";
import Application from "../models/Application.js";
import Drive from "../models/Drive.js";
import Notification from "../models/Notification.js";
import AuditLog from "../models/AuditLog.js";
import ApiError from "../utils/ApiError.js";
import { studentsInBatch } from "./batchService.js";
import { loadPublishing, roundsFor } from "./publishingService.js";
import { effectiveDetails, exportTable } from "./recruiterFiles.js";
import { notificationId, notifyMany } from "./notificationService.js";
import { withdrawEmails } from "./emailQueue.js";
import { attendanceRounds, currentMisses, getRules, reachedRound, summariseMarks } from "./participationService.js";

const LABELS = { PRESENT: "Present", ABSENT: "Absent", EXCUSED: "Excused" }, NOT_REACHED = "Not shortlisted", MOST = 5000;
const plain = value => String(value ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const statusLabels = { APPLIED: "Applied", SHORTLISTED: "Shortlisted", INTERVIEW: "Interview", SELECTED: "Selected", OFFERED: "Offered", PLACED: "Placed", REJECTED: "Rejected", WITHDRAWN: "Withdrawn" };

// Roles in one drive can have different rounds: the sheet shows each round once, in order.
function columnsFor(drive, roles) {
  const rounds = [];
  for (const role of roles) for (const round of attendanceRounds(roundsFor(drive, role))) if (!rounds.some(item => item.key === round.key)) rounds.push(round);
  const seen = new Map();
  return rounds.map(round => { const count = (seen.get(plain(round.name)) || 0) + 1; seen.set(plain(round.name), count); return count > 1 ? { ...round, name: `${round.name} (${count})` } : round; });
}
// Someone who withdrew can't be given new marks, but a wrong one can still be corrected.
const canMark = (app, round, stages, marks) => reachedRound(app, round, stages) && (app.status !== "WITHDRAWN" || marks.some(item => item.round === round));

export async function attendanceSheet(companyId, { roleId, passingYear = "" } = {}) {
  const { company, drive, roles } = await loadPublishing(companyId), chosen = roleId ? roles.filter(role => String(role._id) === roleId) : roles;
  if (!chosen.length) throw new ApiError(404, "Role not found for this company");
  const apps = await Application.find({ drive: drive._id, ...(roleId ? { role: roleId } : {}), ...await studentsInBatch(passingYear) }).select("student role status currentStageKey currentStageName appliedAt createdAt requests snapshot").limit(MOST + 1).lean();
  if (apps.length > MOST) throw new ApiError(400, "This company has more than 5,000 applicants. Choose one role.");
  const [records, misses, rules] = await Promise.all([Attendance.find({ drive: drive._id }).lean(), currentMisses(apps.map(app => app.student)), getRules()]);
  const marksOf = new Map(records.map(record => [String(record._id), record.marks])), rounds = columnsFor(drive, chosen);
  const rows = apps.map(app => {
    const details = effectiveDetails(app), role = roles.find(item => String(item._id) === String(app.role)), stages = roundsFor(drive, role) || [], marks = marksOf.get(String(app._id)) || [];
    return { _id: app._id, name: details.name || details.email || "Student", email: details.email || "", rollNumber: details.enrollmentNo || "", branch: details.branch || "", role: role?.title || details.roleTitle || "",
      status: app.status, appliedAt: app.appliedAt || app.createdAt, misses: misses.get(String(app.student)) || 0,
      open: rounds.filter(round => canMark(app, round.key, stages, marks)).map(round => round.key),
      marks: Object.fromEntries(marks.map(({ round, mark, byName, at }) => [round, { mark, byName, at }])) };
  }).sort((a, b) => a.name.localeCompare(b.name) || String(a._id).localeCompare(String(b._id)));
  return { company: { _id: company._id, companyName: company.companyName }, rounds, rows, rules };
}

export async function saveAttendance(admin, companyId, changes) {
  let saved = 0;
  await mongoose.connection.transaction(async session => {
    saved = 0;
    const { company, drive, roles } = await loadPublishing(companyId, session), ids = [...new Set(changes.flatMap(change => change.applications))];
    // Wait for any shortlist being published for this drive, so nobody is marked for a round they have just left.
    await Drive.updateOne({ _id: drive._id }, { $inc: { activityVersion: 1 } }, { session });
    const apps = new Map((await Application.find({ _id: { $in: ids }, drive: drive._id }).select("student company role status currentStageKey snapshot.name").session(session).lean()).map(app => [String(app._id), app]));
    if (apps.size !== ids.length) throw new ApiError(404, "Some applicants were not found. Refresh the sheet.");
    const marks = new Map((await Attendance.find({ _id: { $in: ids } }).session(session).lean()).map(record => [String(record._id), record.marks]));
    const rounds = columnsFor(drive, roles), touched = new Set(), absences = new Map(), corrections = new Map(), at = new Date();
    for (const change of changes) {
      const round = rounds.find(item => item.key === change.round);
      if (!round) throw new ApiError(400, "That round is not part of this company. Refresh the sheet.");
      for (const id of new Set(change.applications)) {
        const app = apps.get(id), stages = roundsFor(drive, roles.find(role => String(role._id) === String(app.role))) || [], before = marks.get(id) || [], old = before.find(item => item.round === round.key);
        if ((old?.mark || "") === change.mark) continue;
        if (!canMark(app, round.key, stages, before)) throw new ApiError(409, `${app.snapshot?.name || "A student"} is not in ${round.name}. Refresh the sheet.`);
        const next = before.filter(item => item.round !== round.key), group = (map, key, value) => map.set(key, [...(map.get(key) || []), value]);
        if (change.mark === "ABSENT") group(absences, round.key, app);
        else if (old?.mark === "ABSENT") group(corrections, `${round.key}|${change.mark}`, { app, notice: old.notice });
        if (change.mark) next.push({ round: round.key, name: round.name, mark: change.mark, by: admin._id, byName: admin.name, at,
          ...(change.mark === "ABSENT" ? { notice: notificationId(`absent:${drive._id}:${round.key}:${+at}`, app.student) } : {}) });
        marks.set(id, next); touched.add(id); saved++;
      }
    }
    if (!saved) return;
    await Attendance.bulkWrite([...touched].map(id => {
      const app = apps.get(id), stages = roundsFor(drive, roles.find(role => String(role._id) === String(app.role))) || [];
      return { updateOne: { filter: { _id: app._id }, update: { $set: { student: app.student, company: app.company, drive: drive._id, role: app.role, marks: marks.get(id), ...summariseMarks(marks.get(id), app, stages) } }, upsert: true } };
    }), { session });

    const [misses, rules] = [await currentMisses([...touched].map(id => apps.get(id).student), session), await getRules(session)], nameOf = key => rounds.find(round => round.key === key).name;
    for (const [round, list] of absences) {
      // The message says how close each student is to a block, so students are told in groups by that number.
      for (const count of new Set(list.map(app => misses.get(String(app.student))))) {
        const message = `${company.companyName}. You’ve missed ${count === 1 ? "1 company" : `${count} companies`}${count < rules.suggestAt ? `; ${rules.suggestAt} can lead to a block` : " and can be blocked from applying"}.`;
        await notifyMany(list.filter(app => misses.get(String(app.student)) === count).map(app => app.student), { key: `absent:${drive._id}:${round}:${+at}`, kind: "ATTENDANCE", company: company._id, title: `Marked absent for ${nameOf(round)}`, message }, session);
      }
    }
    for (const [key, list] of corrections) {
      const [round, mark] = key.split("|"), notices = list.map(item => item.notice).filter(Boolean);
      await Notification.deleteMany({ _id: { $in: notices } }, { session });
      // Only students who already got the absence email are emailed about the correction.
      const emailed = new Set(await withdrawEmails(notices, session));
      for (const email of [true, false]) await notifyMany(list.filter(item => emailed.has(item.notice) === email).map(item => item.app.student), { email, key: `corrected:${drive._id}:${round}:${+at}`, kind: "ATTENDANCE", company: company._id,
        title: `Attendance corrected for ${nameOf(round)}`, message: `${company.companyName}. ${mark ? `You’re now marked ${LABELS[mark].toLowerCase()}` : "Your absence was removed"}.` }, session);
    }
    await AuditLog.create([{ actor: admin._id, actorModel: "Admin", action: "ATTENDANCE_MARKED", target: String(drive._id), details: { companyName: company.companyName, marks: saved, changes: changes.map(({ round, mark, applications }) => ({ round, mark, count: applications.length })) } }], { session });
  });
  return { saved };
}

export async function exportAttendance(companyId, { roleId, passingYear, format }) {
  const { company, rounds, rows } = await attendanceSheet(companyId, { roleId, passingYear });
  const columns = [{ key: "name", header: "Name", width: 26 }, { key: "email", header: "Email", width: 38 }, { key: "rollNumber", header: "Roll number", width: 22, format: "@" }, { key: "branch", header: "Branch", width: 20 }, { key: "role", header: "Role", width: 28 }, { key: "status", header: "Application", width: 18 },
    ...rounds.map(round => ({ key: `round:${round.key}`, header: round.name, width: Math.max(18, round.name.length + 6), choices: Object.values(LABELS) }))];
  const buffer = await exportTable("Attendance", columns, rows.map(row => ({ ...row, status: statusLabels[row.status] || row.status, ...Object.fromEntries(rounds.map(round => [`round:${round.key}`, LABELS[row.marks[round.key]?.mark] || (row.open.includes(round.key) ? "" : NOT_REACHED)])) })), format);
  return { buffer, filename: `attendance-${plain(company.companyName).slice(0, 40) || "company"}.${format}` };
}

const words = { PRESENT: ["p", "present", "yes", "y", "1", "attended"], ABSENT: ["a", "absent", "no", "n", "0"], EXCUSED: ["e", "excused", "leave", "exempt"] };
const markFor = value => attendanceMarks.find(mark => words[mark].includes(plain(value)));
// Reads a filled sheet and says what would change. Nothing is saved: the admin checks the sheet first.
export async function readAttendance(companyId, scope, table) {
  const { rounds, rows } = await attendanceSheet(companyId, scope), headers = (table[0] || []).map(plain);
  const email = headers.findIndex(value => ["email", "emailid", "emailaddress", "studentemail"].includes(value)), roll = headers.findIndex(value => ["rollnumber", "rollno", "enrollmentno", "enrollmentnumber"].includes(value));
  const columns = rounds.map(round => ({ ...round, index: headers.indexOf(plain(round.name)) })).filter(round => round.index >= 0);
  if (email < 0 && roll < 0) throw new ApiError(400, "The file needs an Email or Roll number column.");
  if (!columns.length) throw new ApiError(400, `The file needs a column for at least one round: ${rounds.map(round => round.name).join(", ")}.`);
  const groups = new Map(), problems = [], used = new Set(); let count = 0;
  const problem = (cells, message) => problems.push({ row: cells.rowNumber, message });
  for (const cells of table.slice(1)) {
    const cell = index => index < 0 ? "" : String(cells[index] ?? "").trim(), label = cell(email) || cell(roll);
    const found = rows.filter(row => cell(email) ? row.email.toLowerCase() === cell(email).toLowerCase() : cell(roll) && row.rollNumber && plain(row.rollNumber) === plain(cell(roll)));
    if (found.length !== 1) { problem(cells, !label ? "No email or roll number" : found.length ? `${label} matches more than one applicant` : `${label} did not apply here${scope.passingYear ? " or is in another batch" : ""}`); continue; }
    const row = found[0];
    if (used.has(row)) { problem(cells, `${label} is repeated`); continue; }
    used.add(row);
    for (const round of columns) {
      // An empty cell changes nothing, so a half-filled sheet never wipes earlier marks.
      const value = cell(round.index), mark = markFor(value);
      if (!plain(value) || ["na", plain(NOT_REACHED)].includes(plain(value))) continue;
      if (!mark) { problem(cells, `“${value.slice(0, 30)}” under ${round.name} is not Present, Absent or Excused`); continue; }
      if (!row.open.includes(round.key)) { problem(cells, `${label} is not in ${round.name}`); continue; }
      if (row.marks[round.key]?.mark === mark) continue;
      const key = `${round.key}|${mark}`;
      groups.set(key, groups.get(key) || { round: round.key, mark, applications: [] }); groups.get(key).applications.push(row._id); count++;
    }
  }
  return { changes: [...groups.values()], count, students: used.size, problems: problems.slice(0, 50), problemCount: problems.length };
}
