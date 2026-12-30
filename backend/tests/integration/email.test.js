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
const { notify } = await import("../../services/notificationService.js");
const { setupStage7 } = await import("../../migrations/stage7.js");
const { setupStage8 } = await import("../../migrations/stage8.js");
const { replaceEmailSender } = await import("../../config/email.js");
const { EmailError, flushEmails, resumeEmails } = await import("../../services/emailService.js");
const { runDailyEmail } = await import("../../services/dailyEmailService.js");
const models = {};
for (const name of ["Admin", "Student", "ApprovedStudent", "Drive", "JobRole", "Application", "Company", "Notification", "NotificationRead", "SavedOpportunity", "EmailMessage", "EmailRun"]) models[name] = (await import(`../../models/${name}.js`)).default;
const { Admin, Student, ApprovedStudent, Drive, JobRole, Application, Company, Notification, NotificationRead, SavedOpportunity, EmailMessage, EmailRun } = models;
const dbName = `placement_email_test_${randomUUID().replaceAll("-", "")}`;
let inbox = [], db, fixture, server, base, adminCookie, studentCookie;
before(async () => {
  await mongoose.connect(uri, { dbName, autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 }); db = mongoose.connection.db;
  server = createApp({ rateLimit: false }).listen(0, "127.0.0.1"); await once(server, "listening"); base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.closeAllConnections(); if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.name === dbName && dbName.startsWith("placement_email_test_")) await db.dropDatabase();
  await mongoose.disconnect();
});
beforeEach(async () => {
  await db.dropDatabase(); fixture = await seedLegacyFixture(db); await applyStage2(mongoose.connection); await setupStage4(mongoose.connection, { apply: true }); await setupStage5(mongoose.connection, { apply: true }); await setupStage7(mongoose.connection, { apply: true }); await setupStage8(mongoose.connection, { apply: true });
  inbox = []; resumeEmails(); useFake();
  await Admin.updateOne({ _id: fixture.adminId }, { $set: { permissions: ["companies.manage", "applications.view", "applications.manage", "resumes.view", "applications.export", "rounds.manage", "offers.manage", "queries.manage", "updates.manage"] } });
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
  const { createPublishing, changePublishingStatus, getPublishing } = await import("../../services/publishingService.js");
  const { driveSchema } = await import("../../validators/driveValidator.js");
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
const subjects = to => inbox.filter(message => !to || message.to === to).map(message => message.subject);
const dayMs = 86400000;

test("stage 8 setup is additive and repeatable", async () => {
  assert.equal((await setupStage8(mongoose.connection)).mode, "dry-run"); await setupStage8(mongoose.connection, { apply: true });
  assert.ok((await db.collection("emailmessages").indexes()).some(index => index.expireAfterSeconds === 90 * 86400));
});
test("round results reach each student once, and a quick undo is never emailed", async () => {
  const { graph, applicants } = await createCohort();
  assert.equal(await EmailMessage.countDocuments(), 0, "applying does not email the student who just did it");
  const first = (await report(graph, email(applicants[0]))).body; assert.equal((await publish(first)).status, 200); assert.equal((await publish(first)).status, 200);
  assert.equal((await flushEmails()).sent, 0, "results wait five minutes");
  assert.equal((await undo(first)).status, 200); assert.equal((await flushEmails({ now: later(6) })).sent, 0); assert.equal(await EmailMessage.countDocuments(), 0);
  const second = (await report(graph, email(applicants[0]))).body; assert.equal((await publish(second)).status, 200);
  assert.equal((await flushEmails({ now: later(6) })).sent, 1); assert.equal((await flushEmails({ now: later(7) })).sent, 0);
  assert.deepEqual(subjects(email(applicants[0])), ["Recruitment Test: Recruitment round update"]); assert.match(inbox[0].text, /Shortlisted for Test/);
  assert.equal((await undo(second)).status, 200); await flushEmails({ now: later(12) });
  assert.deepEqual(subjects(), ["Recruitment Test: Recruitment round update", "Recruitment Test: Recruitment result corrected"]);
});
test("a change that fails to save leaves no email behind", async () => {
  await assert.rejects(mongoose.connection.transaction(async session => { await notify({ key: "x", recipient: fixture.studentId, kind: "QUERY", title: "Reply", message: "Hello" }, session); throw new Error("stop"); }), /stop/);
  assert.equal(await Notification.countDocuments({ title: "Reply" }), 0); assert.equal(await EmailMessage.countDocuments(), 0);
});
const reply = (key, recipient = fixture.studentId, kind = "QUERY") => notify({ key, recipient, kind, title: "Query answered", message: `${key}\nBody` });
test("students choose their emails, and people without access get none", async () => {
  assert.deepEqual((await request("/api/student/email-alerts")).body.topics, { applications: true, queries: true, drives: true, notices: true });
  const topics = { applications: true, queries: false, drives: false, notices: false };
  assert.equal((await request("/api/student/email-alerts", { method: "PUT", body: { queries: false } })).status, 400);
  assert.deepEqual((await request("/api/student/email-alerts", { method: "PUT", body: topics })).body.topics, topics); assert.deepEqual((await request("/api/student/email-alerts")).body.topics, topics);
  await reply("one"); assert.deepEqual(await flushEmails(), { sent: 0, skipped: 1, failed: 0, waiting: false });
  await Student.updateOne({ _id: fixture.studentId }, { $unset: { emailOff: 1 } }); await ApprovedStudent.updateMany({}, { $set: { isActive: false } });
  await reply("two"); assert.equal((await flushEmails()).skipped, 1); assert.equal(inbox.length, 0);
  assert.equal((await runDailyEmail()).queued, 0);
});
test("failures retry only when it is safe, and a full quota pauses without losing email", async () => {
  let outcome = "RETRY", calls = 0; useFake({}, async () => { calls++; throw new EmailError(outcome, "synthetic"); });
  await reply("retry"); await flushEmails(); await flushEmails(); assert.equal(calls, 1, "waits before trying again");
  await flushEmails({ now: later(2) }); assert.equal(calls, 2); assert.equal((await EmailMessage.findOne()).state, "PENDING");
  for (const minutes of [10, 60, 300]) await flushEmails({ now: later(minutes) }); assert.equal(calls, 5); assert.equal((await EmailMessage.findOne()).state, "FAILED");
  await EmailMessage.deleteMany(); outcome = "UNKNOWN"; await reply("unknown"); await flushEmails(); await flushEmails({ now: later(300) }); assert.equal(calls, 6, "may have arrived, so never repeated");
  await EmailMessage.deleteMany(); outcome = "PAUSE"; await reply("a"); await reply("b"); await flushEmails(); await flushEmails(); assert.equal(calls, 7);
  assert.equal(await EmailMessage.countDocuments({ state: "PENDING", attempts: 0 }), 2);
  useFake(); await flushEmails({ now: later(16) }); assert.equal(inbox.length, 2);
  await reply("old"); await flushEmails({ now: later(73 * 60) }); assert.equal(inbox.length, 2, "old news is dropped");
});
test("two servers never send the same email", async () => {
  await reply("shared"); await EmailMessage.updateMany({}, { $set: { state: "SENDING", lockedUntil: new Date(Date.now() + 60000) } });
  assert.equal((await flushEmails()).sent, 0, "another server is sending it");
  await flushEmails({ now: later(5) }); assert.equal((await EmailMessage.findOne()).state, "FAILED"); assert.equal(inbox.length, 0);
});
test("the daily allowance keeps room for personal updates", async () => {
  useFake({ limit: 5 });
  const base = { student: fixture.studentId, topic: "daily", priority: 2, nextAttemptAt: new Date(), giveUpAt: later(60)(), content: { subject: "Daily", heading: "Daily", link: { label: "Open", path: "/" } } };
  await EmailMessage.insertMany(Array.from({ length: 6 }, (_, index) => ({ ...base, _id: `d:${index}` }))); assert.equal((await flushEmails()).sent, 4);
  await reply("first"); await reply("second"); assert.deepEqual(await flushEmails(), { sent: 1, skipped: 0, failed: 0, waiting: true });
  assert.deepEqual(subjects().slice(4), ["Query answered: first"]);
});
test("a test computer queues and sends only for its own addresses", async () => {
  const other = await Student.create({ ...fixture.student, _id: new mongoose.Types.ObjectId(), email: "other@example.invalid", googleId: "other", resume: undefined }); await ApprovedStudent.create({ email: other.email, role: "student", isActive: true });
  await reply("live", other._id); useFake({ onlyTo: new Set(["student@example.invalid"]) });
  await reply("mine"); await reply("theirs", other._id); assert.equal((await flushEmails()).sent, 1); assert.deepEqual(subjects(), ["Query answered: mine"]);
  assert.deepEqual((await EmailMessage.find({ state: "PENDING" })).map(message => message.content.subject), ["Query answered: live"]);
  await runDailyEmail(); assert.deepEqual((await EmailRun.find()).map(run => run.mode), ["TEST"]);
  useFake(); assert.equal((await runDailyEmail()).alreadyDone, undefined, "the live run still happens");
});
test("the daily email lists only what each student can use, once", async () => {
  const { graph, applicants } = await createCohort(), analyst = String(graph.roles[1]._id), now = new Date();
  await Drive.updateMany({ _id: { $ne: graph.drive._id } }, { $set: { status: "CLOSED" } });
  // Closes tomorrow: applicants have applied, one newcomer qualifies and one does not.
  await Drive.updateOne({ _id: graph.drive._id }, { $set: { registrationDeadline: new Date(now.getTime() + dayMs) } });
  const make = async (name, fields) => { const student = await Student.create({ ...fixture.student, _id: new mongoose.Types.ObjectId(), name, email: `${name}@example.invalid`, googleId: name, course: "B.Tech", passingYear: 2027, resume: undefined, ...fields }); await ApprovedStudent.create({ email: student.email, role: "student", isActive: true }); return student; };
  await make("ready", {}); await make("low", { cgpa: 5 }); await make("quiet", { emailOff: ["drives"] }); await make("placed", { placementStatus: "PLACED" });
  await PlacementPolicyBlock();
  const run = await runDailyEmail(now); assert.equal(run.queued, 1); assert.equal((await runDailyEmail(now)).alreadyDone, true); await flushEmails();
  assert.deepEqual(inbox.map(message => [message.to, message.subject]), [["ready@example.invalid", "Recruitment Test closes tomorrow"]]); assert.match(inbox[0].text, /2 roles, Closes tomorrow/);
  // Next day: a notice for one branch, no repeat of the drive that has closed.
  const post = await request("/api/admin/notices", { cookie: adminCookie, method: "POST", body: { title: "Bring your ID card", body: "To every drive.", audience: { courses: [], branches: ["CSE"], years: [2027] } } }); assert.equal(post.status, 201, JSON.stringify(post.body));
  await Student.updateOne({ email: "low@example.invalid" }, { $set: { branch: "ECE" } }); inbox = [];
  const tomorrow = new Date(now.getTime() + dayMs + 60000); await runDailyEmail(tomorrow); await flushEmails({ now: () => tomorrow });
  assert.ok(inbox.every(message => message.subject === "News from your placement team")); assert.equal(inbox.some(message => message.to === "low@example.invalid"), false); assert.equal(inbox.some(message => message.to === "quiet@example.invalid"), true);
  assert.match(inbox[0].text, /Bring your ID card \(To every drive\.\)/); assert.ok(analyst && applicants.length);
});
const PlacementPolicyBlock = () => db.collection("placementpolicies").updateOne({ _id: "college" }, { $set: { furtherApplications: "BLOCK" } });
test("only the scheduler's secret can start the daily email", async () => {
  const call = (secret, headers = {}) => fetch(`${base}/api/jobs/daily-email`, { method: "POST", headers: { ...(secret ? { Authorization: `Bearer ${secret}` } : {}), ...headers } }), secret = "synthetic-reminder-secret-".repeat(2);
  delete process.env.REMINDER_SECRET; assert.equal((await call(secret)).status, 503);
  process.env.REMINDER_SECRET = secret; assert.equal((await call()).status, 403); assert.equal((await call("wrong")).status, 401);
  assert.equal((await call(secret, { Cookie: adminCookie })).status, 403);
  const done = await call(secret); assert.equal(done.status, 202); assert.equal((await done.json()).success, true); await flushEmails();
  replaceEmailSender(null); assert.equal((await call(secret)).status, 503); await reply("off"); assert.equal(await EmailMessage.countDocuments({ "content.subject": /off/ }), 0);
});
