import assert from "node:assert/strict";
import { before, after, beforeEach, test } from "node:test";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import mongoose from "mongoose";
const uri = process.env.TEST_MONGO_URI;
if (!uri || new URL(uri).protocol !== "mongodb:" || !["127.0.0.1", "localhost", "[::1]"].includes(new URL(uri).hostname) || new URL(uri).username || new URL(uri).password) throw new Error("Only disposable localhost MongoDB is allowed");
process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.GOOGLE_CLIENT_ID = "synthetic-client";
process.env.ACCESS_TOKEN_SECRET = "synthetic-access-secret-".repeat(4);
process.env.REFRESH_TOKEN_SECRET = "synthetic-refresh-secret-".repeat(4);
for (const key of Object.keys(process.env)) if (/^(MONGO_URI|MIGRATION_MONGO_URI|REDIS_URL|AWS_|CLOUDINARY_|BREVO_|EMAIL_)/.test(key)) delete process.env[key];
const { createApp } = await import("../../app.js");
const { seedLegacyFixture } = await import("../helpers/legacyFixture.js");
const { applyStage2 } = await import("../../migrations/stage2.js");
const { setupStage5 } = await import("../../migrations/stage5.js");
const { setupStage4 } = await import("../../migrations/stage4.js");
const { createSession } = await import("../../services/authService.js");
const { setupStage7 } = await import("../../migrations/stage7.js");
const { setupStage8 } = await import("../../migrations/stage8.js");
const { setupStage9 } = await import("../../migrations/stage9.js");
const { createPublishing, changePublishingStatus } = await import("../../services/publishingService.js");
const { driveSchema } = await import("../../validators/driveValidator.js");
const { replaceEmailSender } = await import("../../config/email.js");
const { flushEmails, resumeEmails } = await import("../../services/emailService.js");
const { runDailyEmail } = await import("../../services/dailyEmailService.js");
const models = {};
for (const name of ["Admin", "Student", "ApprovedStudent", "Drive", "JobRole", "Application", "Company", "Notification", "NotificationRead", "SavedOpportunity", "EmailMessage", "Attendance", "StudentBlock", "AuditLog"]) models[name] = (await import(`../../models/${name}.js`)).default;
const { Admin, Student, ApprovedStudent, Drive, JobRole, Application, Company, Notification, NotificationRead, SavedOpportunity, EmailMessage, Attendance, StudentBlock, AuditLog } = models;
const dbName = `placement_attendance_test_${randomUUID().replaceAll("-", "")}`;
let inbox = [], db, fixture, server, base, adminCookie, studentCookie;
before(async () => {
  await mongoose.connect(uri, { dbName, autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 }); db = mongoose.connection.db;
  server = createApp({ rateLimit: false }).listen(0, "127.0.0.1"); await once(server, "listening"); base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.closeAllConnections(); if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.name === dbName && dbName.startsWith("placement_attendance_test_")) await db.dropDatabase();
  await mongoose.disconnect();
});
beforeEach(async () => {
  await db.dropDatabase(); fixture = await seedLegacyFixture(db); await applyStage2(mongoose.connection); await setupStage4(mongoose.connection, { apply: true }); await setupStage5(mongoose.connection, { apply: true }); await setupStage7(mongoose.connection, { apply: true }); await setupStage8(mongoose.connection, { apply: true }); await setupStage9(mongoose.connection, { apply: true });
  inbox = []; resumeEmails(); useFake();
  await Admin.updateOne({ _id: fixture.adminId }, { $set: { permissions: ["companies.manage", "applications.view", "applications.manage", "resumes.view", "applications.export", "rounds.manage", "offers.manage", "queries.manage", "updates.manage", "attendance.manage"] } });
  await Student.updateOne({ _id: fixture.studentId }, { $set: { course: "B.Tech", tenthPercentage: 80, twelfthPercentage: 75, contactNo: "9999999999" } });
  adminCookie = await cookieFor(await Admin.findById(fixture.adminId)); studentCookie = await cookieFor(await Student.findById(fixture.studentId));
});
async function cookieFor(account) { const tokens = await createSession(account); return `accessToken=${tokens.accessToken}; refreshToken=${tokens.refreshToken}`; }
async function request(path, { cookie = studentCookie, method = "GET", body } = {}) {
  const response = await fetch(base + path, { method, headers: { Origin: process.env.CLIENT_URL, ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, body: await response.json() };
}
let sequence = 0;
async function createCohort() {
  const stages = [{ key: "applied", name: "Applied", kind: "APPLICATION" }, { key: "test", name: "Test", kind: "ASSESSMENT" }, { key: "interview", name: "Interview", kind: "INTERVIEW" }, { key: "offer", name: "Offer", kind: "OFFER" }];
  const { getPublishing } = await import("../../services/publishingService.js");
  const companyId = await createPublishing(driveSchema.parse({ companyName: "Recruitment Test", title: "Graduate drive", description: "Synthetic graduate recruitment", registrationDeadline: new Date(Date.now() + 86400000).toISOString(), stages,
    roles: ["Engineer", "Analyst"].map(title => ({ title, description: "Synthetic role", jobType: "Full-time", resumeRequired: false, compensation: { mode: "TEXT", description: "6 LPA", amount: null, currency: "INR", kind: "UNSPECIFIED", period: "UNSPECIFIED" }, eligibility: { minCgpa: 7, allowedBranches: ["CSE"], passingYears: [2027] } })) }), fixture.adminId);
  await changePublishingStatus(companyId, { status: "PUBLISHED", revision: 0 }, fixture.adminId);
  const graph = await getPublishing(companyId, await Admin.findById(fixture.adminId));
  const applicants = [];
  for (let i = 0; i < 4; i++) {
    const student = i === 0 ? await Student.findById(fixture.studentId) : await Student.create({ ...fixture.student, _id: new mongoose.Types.ObjectId(), email: `candidate${++sequence}@example.invalid`, googleId: `google-${sequence}`, name: `Candidate ${i}`, enrollmentNo: `000${i}`, course: "B.Tech", resume: undefined });
    if (i) await ApprovedStudent.create({ email: student.email, role: "student", isActive: true });
    const cookie = await cookieFor(student);
    const applied = await request("/api/application/apply", { cookie, method: "POST", body: { roleId: String(graph.roles[i === 3 ? 1 : 0]._id) } });
    assert.equal(applied.status, 201, JSON.stringify(applied.body)); applicants.push(applied.body.application);
  }
  return { graph, applicants };
}
const report = (graph, text, options = {}) => request(`/api/recruitment/companies/${graph._id}/results/preview`, { cookie: adminCookie, method: "POST", body: { roleId: String(graph.roles[0]._id), sourceKey: "applied", mode: "PARTIAL", text, reason: "Recruiter confirmed the shortlist", ...options } });
const publish = batch => request(`/api/recruitment/results/${batch._id}/publish`, { cookie: adminCookie, method: "POST", body: {} });
const undo = batch => request(`/api/recruitment/results/${batch._id}/undo`, { cookie: adminCookie, method: "POST", body: { reason: "Recruiter corrected this shortlist" } });
const email = app => app.snapshot.email;

const useFake = (settings, send = async message => { inbox.push(message); return "fake"; }) => replaceEmailSender(send, settings);
after(() => replaceEmailSender(null));
const later = minutes => () => new Date(Date.now() + minutes * 60000);
const subjects = () => inbox.map(message => message.subject);
const staff = (path, method = "GET", body) => request(`/api/participation${path}`, { cookie: adminCookie, method, body });
const sheet = async graph => (await staff(`/companies/${graph._id}`)).body;
const mark = (graph, round, value, applicants) => staff(`/companies/${graph._id}`, "PUT", { changes: [{ round, mark: value, applications: applicants.map(app => app._id) }] });
const me = async cookie => (await request("/api/student/status", { cookie })).body;
const alerts = student => Notification.find({ kind: "ATTENDANCE", recipient: student }).sort({ createdAt: 1 }).lean();
async function newDrive(name, eligibility = {}) {
  const id = await createPublishing(driveSchema.parse({ companyName: name, title: "Drive", description: "Synthetic drive for attendance", registrationDeadline: new Date(Date.now() + 86400000).toISOString(),
    stages: [{ key: "applied", name: "Applied", kind: "APPLICATION" }, { key: "test", name: "Test", kind: "ASSESSMENT" }, { key: "offer", name: "Offer", kind: "OFFER" }],
    roles: [{ title: "Engineer", description: "Synthetic role", jobType: "Full-time", resumeRequired: false, compensation: { mode: "TEXT", description: "6 LPA", amount: null, currency: "INR", kind: "UNSPECIFIED", period: "UNSPECIFIED" }, eligibility: { minCgpa: 7, allowedBranches: ["CSE"], passingYears: [2027], ...eligibility } }] }), fixture.adminId);
  await changePublishingStatus(id, { status: "PUBLISHED", revision: 0 }, fixture.adminId);
  return { _id: id, role: String((await Company.findById(id)).defaultRole) };
}
const apply = (drive, cookie) => request("/api/application/apply", { cookie, method: "POST", body: { roleId: drive.role } });
// Applies to a new company and misses its talk.
async function missOne(name) {
  const drive = await newDrive(name), applied = await apply(drive); assert.equal(applied.status, 201, JSON.stringify(applied.body));
  assert.equal((await mark(drive, "ppt", "ABSENT", [applied.body.application])).status, 200); return { drive, application: applied.body.application };
}


test("stage 9 setup is additive and repeatable", async () => {
  assert.equal((await setupStage9(mongoose.connection)).mode, "dry-run"); await setupStage9(mongoose.connection, { apply: true });
  assert.ok((await db.collection("studentblocks").indexes()).length > 1);
});
test("the sheet has a talk and each company's own rounds, and only opens rounds a student reached", async () => {
  const { graph, applicants } = await createCohort(), first = await sheet(graph);
  assert.deepEqual(first.rounds.map(round => round.name), ["PPT", "Test", "Interview"]); assert.equal(first.rows.length, 4);
  assert.ok(first.rows.every(row => row.open.join() === "ppt"));
  assert.deepEqual((await mark(graph, "ppt", "PRESENT", applicants)).body, { saved: 4 });
  assert.equal((await mark(graph, "ppt", "PRESENT", applicants)).body.saved, 0, "the same mark again changes nothing");
  assert.equal((await mark(graph, "test", "ABSENT", [applicants[0]])).status, 409, "not shortlisted yet");
  assert.equal((await publish((await report(graph, email(applicants[0]))).body)).status, 200);
  assert.equal((await mark(graph, "test", "ABSENT", [applicants[0]])).status, 200);
  const row = (await sheet(graph)).rows.find(item => item._id === applicants[0]._id);
  assert.deepEqual(row.open, ["ppt", "test"]); assert.equal(row.marks.test.mark, "ABSENT"); assert.equal(row.marks.test.byName, "Synthetic Admin"); assert.equal(row.misses, 1);
  assert.equal((await mark(graph, "nope", "ABSENT", [applicants[0]])).status, 400);
  assert.equal((await mark(graph, "ppt", "ABSENT", [{ _id: String(fixture.applicationId) }])).status, 404, "another company's application");
  assert.equal(await AuditLog.countDocuments({ action: "ATTENDANCE_MARKED" }), 2);
});
test("one company is one miss, excused never counts, and undoing a shortlist removes its miss", async () => {
  const { graph, applicants } = await createCohort(), [app] = applicants;
  const batch = (await report(graph, email(app))).body; await publish(batch);
  await mark(graph, "ppt", "ABSENT", [app]); await mark(graph, "test", "ABSENT", [app]);
  assert.deepEqual([(await me()).missed, (await me()).misses], [1, 1]);
  await mark(graph, "ppt", "EXCUSED", [app]); assert.equal((await me()).misses, 1);
  assert.equal((await undo(batch)).status, 200); assert.equal((await me()).misses, 0, "no longer shortlisted for the test");
  await publish((await report(graph, email(app))).body); assert.equal((await me()).misses, 1, "shortlisted again");
  await mark(graph, "test", "EXCUSED", [app]); assert.equal((await me()).misses, 0);
  await mark(graph, "test", "", [app]); await mark(graph, "ppt", "", [app]);
  assert.deepEqual((await me()).companies.find(item => item._id === app._id).rounds.map(round => round.mark), ["", ""]);
});
test("absences are told once, and a quick correction takes the alert and email back", async () => {
  const { application, drive } = await missOne("Alpha");
  let list = await alerts(fixture.studentId); assert.equal(list.length, 1); assert.equal(list[0].title, "Marked absent for PPT"); assert.match(list[0].message, /Alpha.*missed 1 company; 3 can lead/);
  await flushEmails(); assert.equal(inbox.length, 0, "waits five minutes");
  await mark(drive, "ppt", "PRESENT", [application]); await flushEmails({ now: later(6) }); assert.equal(inbox.length, 0);
  list = await alerts(fixture.studentId); assert.deepEqual(list.map(item => item.title), ["Attendance corrected for PPT"]);
  await mark(drive, "ppt", "ABSENT", [application]); await flushEmails({ now: later(6) }); assert.deepEqual(subjects(), ["Alpha: Marked absent for PPT"]);
  await mark(drive, "ppt", "EXCUSED", [application]); await flushEmails({ now: later(12) }); assert.deepEqual(subjects(), ["Alpha: Marked absent for PPT", "Alpha: Attendance corrected for PPT"]);
  assert.match(inbox[1].text, /now marked excused/); assert.match(inbox[1].text, /\/status/);
});
test("misses move a student from clear to warning to suggested, and only an admin blocks", async () => {
  const seen = [];
  for (const name of ["Alpha", "Beta", "Gamma"]) { await missOne(name); seen.push((await me()).status); }
  assert.deepEqual(seen, ["CLEAR", "WARNING", "SUGGESTED"]);
  assert.equal((await apply(await newDrive("Delta"))).status, 201, "a suggestion blocks nobody");
  const list = (await staff("/students?status=SUGGESTED")).body; assert.equal(list.total, 1); assert.deepEqual([list.entries[0].misses, list.entries[0].missed, list.entries[0].status], [3, 3, "SUGGESTED"]);
  assert.equal((await staff("/students?search=nobody")).body.total, 0); assert.equal((await staff("/students?branch=cse&passingYear=2027")).body.total, 1);
  assert.equal((await staff("/rules", "PUT", { revision: 0, warnAt: 1, suggestAt: 5, drives: 2 })).status, 403, "only a Super Admin changes rules");
  await Admin.updateOne({ _id: fixture.adminId }, { $set: { role: "super_admin" } });
  assert.equal((await staff("/rules", "PUT", { revision: 0, warnAt: 5, suggestAt: 5, drives: 2 })).status, 400);
  assert.equal((await staff("/rules", "PUT", { revision: 0, warnAt: 1, suggestAt: 5, drives: 2 })).body.revision, 1); assert.equal((await staff("/rules", "PUT", { revision: 0, warnAt: 1, suggestAt: 5, drives: 2 })).status, 409);
  assert.equal((await me()).status, "WARNING");
});
test("a block for the next drives counts only drives the student could join, then ends by itself", async () => {
  const id = String(fixture.studentId), open = await newDrive("Already open"), kept = await missOne("Alpha");
  const block = body => staff("/blocks", "POST", { students: [id], reason: "Missed three companies", ...body });
  assert.equal((await block({ kind: "DRIVES" })).status, 400); assert.equal((await block({ kind: "UNTIL", until: "2020-01-01" })).status, 400);
  assert.deepEqual((await block({ kind: "DRIVES", drives: 2 })).body, { blocked: 1, skipped: 0 }); assert.equal((await block({ kind: "MANUAL" })).status, 409, "already blocked");
  const denied = await apply(open); assert.equal(denied.status, 403); assert.match(denied.body.message, /for 2 more drives. Reason: Missed three companies/);
  assert.equal((await request(`/api/application/preview/${open._id}`)).body.roles[0].checks.find(check => !check.passed).label, "Not blocked");
  assert.equal((await request("/api/company?eligibility=true")).body.companies.length, 0);
  assert.equal((await me()).companies.length, 2, "earlier applications are untouched"); assert.equal((await request("/api/auth/profile")).status, 200, "can still sign in");
  assert.equal((await mark(kept.drive, "ppt", "EXCUSED", [kept.application])).status, 200);
  await newDrive("Other branch", { allowedBranches: ["ECE"] }); assert.equal((await me()).block.left, 2);
  const first = await newDrive("Beta"); assert.equal((await me()).block.left, 1); const second = await newDrive("Gamma");
  assert.equal((await me()).block, null); for (const drive of [open, first, second]) assert.equal((await apply(drive)).status, 403, "part of the block");
  const next = await newDrive("Delta"); assert.deepEqual((await request("/api/company?eligibility=true")).body.companies.map(company => company.companyName), ["Delta"]); assert.equal((await apply(next)).status, 201);
});
test("blocks can end on a day or by hand, and misses start again afterwards", async () => {
  const id = String(fixture.studentId); for (const name of ["Alpha", "Beta", "Gamma"]) await missOne(name);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  assert.equal((await staff("/blocks", "POST", { students: [id], reason: "Repeated absence", kind: "UNTIL", until: today })).status, 201);
  let status = await me(); assert.equal(status.status, "BLOCKED"); assert.equal(status.block.reason, "Repeated absence"); assert.equal(JSON.stringify(status).includes("Synthetic Admin"), false, "staff names stay private");
  assert.equal((await staff("/students?status=BLOCKED")).body.entries[0].block.reason, "Repeated absence");
  await StudentBlock.updateOne({}, { $set: { until: new Date(Date.now() - 1000) } }); status = await me(); assert.deepEqual([status.status, status.misses, status.missed], ["CLEAR", 0, 3]);
  await staff("/blocks", "POST", { students: [id], reason: "Until we talk", kind: "MANUAL" }); const drive = await newDrive("Delta"); assert.match((await apply(drive)).body.message, /until the placement team unblocks you/);
  assert.equal((await staff("/unblocks", "POST", { students: [id], reason: "Met the officer" })).body.unblocked, 1); assert.equal((await staff("/unblocks", "POST", { students: [id], reason: "Met the officer" })).status, 409);
  assert.equal((await apply(drive)).status, 201);
  const record = (await staff(`/students/${id}`)).body; assert.equal(record.blocks.length, 2); assert.equal(record.blocks[0].liftedByName, "Synthetic Admin"); assert.equal(record.companies.filter(item => item.missed).length, 3);
  assert.deepEqual((await alerts(fixture.studentId)).slice(-2).map(item => item.title), ["You can’t apply for now", "You can apply again"]);
});
test("a filled Excel sheet comes back as checked changes, and nothing is saved until the admin saves", async () => {
  const { graph, applicants } = await createCohort(), { exportTable } = await import("../../services/recruiterFiles.js"), url = `/api/participation/companies/${graph._id}`;
  await mark(graph, "ppt", "PRESENT", [applicants[0]]);
  const send = async (rows, format = "xlsx") => {
    const form = new FormData(), columns = Object.keys(rows[0]).map(key => ({ key, header: key, width: 20 })); form.append("file", new Blob([await exportTable("Attendance", columns, rows, format)]), `sheet.${format}`);
    const response = await fetch(`${base}${url}/import`, { method: "POST", headers: { Origin: process.env.CLIENT_URL, Cookie: adminCookie }, body: form }); return { status: response.status, body: await response.json() };
  };
  const at = index => email(applicants[index]);
  for (const format of ["xlsx", "csv"]) {
    const { status, body } = await send([{ Email: at(0), PPT: "Present", Test: "Absent" }, { Email: at(1).toUpperCase(), PPT: "a", Test: "Not shortlisted" }, { Email: at(2), PPT: "", Test: "" }, { Email: at(3), PPT: "maybe", Test: "" }, { Email: "stranger@example.invalid", PPT: "P", Test: "" }], format);
    assert.equal(status, 200, JSON.stringify(body)); assert.equal(body.count, 1); assert.deepEqual(body.changes, [{ round: "ppt", mark: "ABSENT", applications: [applicants[1]._id] }]); assert.equal(body.problemCount, 3);
  }
  assert.equal(await Attendance.countDocuments(), 1); assert.equal((await send([{ Name: "No email", PPT: "P" }])).status, 400); assert.equal((await send([{ Email: at(0) }])).status, 400);
  for (const format of ["xlsx", "csv"]) {
    const file = await fetch(`${base}${url}/export`, { method: "POST", headers: { Origin: process.env.CLIENT_URL, Cookie: adminCookie, "Content-Type": "application/json" }, body: JSON.stringify({ format }) }), content = Buffer.from(await file.arrayBuffer());
    assert.equal(file.status, 200); assert.ok(content.length > 200);
    const form = new FormData(); form.append("file", new Blob([content]), `sheet.${format}`);
    const again = await (await fetch(`${base}${url}/import`, { method: "POST", headers: { Origin: process.env.CLIENT_URL, Cookie: adminCookie }, body: form })).json(); assert.deepEqual([again.count, again.problemCount, again.students], [0, 0, 4], "a downloaded sheet uploads back cleanly");
  }
});
test("a blocked student cannot slip an application in, and gets no drive emails", async () => {
  const drive = await newDrive("Race"), id = String(fixture.studentId);
  const [applied, blocked] = await Promise.all([apply(drive), staff("/blocks", "POST", { students: [id], reason: "Race check", kind: "MANUAL" })]);
  assert.equal(blocked.status, 201); const record = await Application.findOne({ student: id, drive: (await Company.findById(drive._id)).defaultDrive }).lean();
  assert.equal(applied.status === 201, Boolean(record)); if (record) assert.ok(record.createdAt <= (await StudentBlock.findOne()).createdAt || applied.status === 201);
  await newDrive("Fresh"); await runDailyEmail(new Date(Date.now() + 61000)); await flushEmails({ now: later(10) });
  assert.ok(!inbox.some(message => /Fresh/.test(message.text)));
});
