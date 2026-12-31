import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import express from "express";
import mongoose from "mongoose";

// Disposable synthetic preview only. It never loads the application's .env.
if (process.env.NODE_ENV === "production") throw new Error("The synthetic preview cannot run in production");
const uri = process.env.TEST_MONGO_URI;
const target = new URL(uri);
if (target.protocol !== "mongodb:" || !["127.0.0.1", "localhost", "[::1]"].includes(target.hostname) || target.username || target.password) throw new Error("TEST_MONGO_URI must point to an unauthenticated localhost replica set");
const root = fileURLToPath(new URL("../../", import.meta.url));
process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "http://localhost:5187";
process.env.GOOGLE_CLIENT_ID = "synthetic-preview";
process.env.ACCESS_TOKEN_SECRET = `preview-access-${randomUUID()}-${randomUUID()}`;
process.env.REFRESH_TOKEN_SECRET = `preview-refresh-${randomUUID()}-${randomUUID()}`;
process.env.VITE_API_URL = "http://localhost:9107/api";
process.env.VITE_GOOGLE_CLIENT_ID = "synthetic-preview";
for (const key of Object.keys(process.env)) if (key === "MONGO_URI" || key === "REDIS_URL" || key.startsWith("AWS_") || key.startsWith("CLOUDINARY_") || key.startsWith("BREVO_") || key.startsWith("EMAIL_")) delete process.env[key];
const dbName = `placement_portal_preview_${randomUUID().replaceAll("-", "")}`;
let vite, api;
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await vite?.close();
  if (api) { api.closeAllConnections(); await new Promise(resolve => api.close(resolve)); }
  if (mongoose.connection.name === dbName) await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
}
try {
  await mongoose.connect(uri, { dbName, autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 });
  const { seedLegacyFixture } = await import("../tests/helpers/legacyFixture.js");
  const { applyStage2 } = await import("../migrations/stage2.js");
  const fixture = await seedLegacyFixture(mongoose.connection.db);
  await applyStage2(mongoose.connection);
  const { setupStage4 } = await import("../migrations/stage4.js");
  await setupStage4(mongoose.connection, { apply: true });
  const { setupStage5 } = await import("../migrations/stage5.js");
  await setupStage5(mongoose.connection, { apply: true });
  const { setupStage6 } = await import("../migrations/stage6.js");
  await setupStage6(mongoose.connection, { apply: true });
  const { setupStage7 } = await import("../migrations/stage7.js");
  await setupStage7(mongoose.connection, { apply: true });
  const { setupStage8 } = await import("../migrations/stage8.js");
  await setupStage8(mongoose.connection, { apply: true });
  const { setupStage9 } = await import("../migrations/stage9.js");
  await setupStage9(mongoose.connection, { apply: true });
  // Emails are kept in memory and shown at /__emails; none is ever sent.
  const { replaceEmailSender } = await import("../config/email.js"), emails = [];
  replaceEmailSender(async email => { emails.push(email); return "preview"; });
  const { default: Admin } = await import("../models/Admin.js");
  const { bootstrapSuperAdmin } = await import("../services/adminManagementService.js");
  await bootstrapSuperAdmin(fixture.admin.email, { apply: true });
  const limitedAdmin = await Admin.create({ name: "Read-only Admin", email: "reader@example.invalid", role: "admin", permissions: ["students.view", "applications.view"] });
  const { default: Student } = await import("../models/Student.js");
  await Student.updateOne({ _id: fixture.studentId }, { $set: { course: "B.Tech", tenthPercentage: 80, twelfthPercentage: 75 } });
  const { default: ApprovedStudent } = await import("../models/ApprovedStudent.js");
  await ApprovedStudent.create({ email: "new-student@example.invalid", role: "student", isActive: true });
  const newStudent = await Student.create({ name: "Google Display Name", email: "new-student@example.invalid", role: "student", profileCompleted: false });
  const { driveSchema } = await import("../validators/driveValidator.js");
  const { createPublishing, changePublishingStatus } = await import("../services/publishingService.js");
  const role = { title: "Software Engineer", description: "Build web applications with the team.", location: "Delhi / Remote", domain: "TECH", jobType: "Full-time", resumeRequired: true,
    compensation: { mode: "TEXT", description: "6 LPA fixed + performance bonus", amount: null, currency: "INR", kind: "UNSPECIFIED", period: "UNSPECIFIED" },
    eligibility: { minCgpa: 7, minTenthPercentage: 60, minTwelfthPercentage: 60, minDiplomaPercentage: 60, educationRequirement: "TWELFTH_OR_DIPLOMA", allowedBranches: ["CSE"], passingYears: [2027] } };
  const companyId = await createPublishing(driveSchema.parse({ companyName: "Student Experience Demo", title: "Graduate Hiring 2027", description: "A disposable drive for testing applications and notifications.",
    registrationDeadline: new Date(Date.now() + 3600000 * 12).toISOString(), driveDate: new Date(Date.now() + 86400000).toISOString(),
    stages: [{ key: "applied", name: "Applied", kind: "APPLICATION" }, { key: "test", name: "Aptitude test", kind: "ASSESSMENT" }, { key: "interview", name: "Interview", kind: "INTERVIEW" }, { key: "offer", name: "Offer", kind: "OFFER" }],
    roles: [role, { ...role, title: "Research Engineer", eligibility: { ...role.eligibility, minCgpa: 9 } }],
  }), fixture.adminId);
  await changePublishingStatus(companyId, { status: "PUBLISHED", revision: 0 }, fixture.adminId);
  const { default: Application } = await import("../models/Application.js");
  const { default: JobRole } = await import("../models/JobRole.js");
  const { default: Company } = await import("../models/Company.js");
  const { getPublishing } = await import("../services/publishingService.js");
  const { applicationSnapshot } = await import("../services/applicationService.js");
  const demo = await getPublishing(companyId, await Admin.findById(fixture.adminId));
  for (let index = 0; index < 4; index++) {
    const student = index === 0 ? await Student.findById(fixture.studentId) : await Student.create({ ...fixture.student, _id: new mongoose.Types.ObjectId(), name: `Demo Candidate ${index}`, email: `talent${index}@example.invalid`, course: "B.Tech", resume: undefined });
    if (index) await ApprovedStudent.create({ email: student.email, isActive: true });
    const selectedRole = await JobRole.findById(demo.roles[index === 3 ? 1 : 0]._id);
    await Application.create({ student: student._id, company: companyId, drive: demo.drive._id, role: selectedRole._id, workflowVersion: 5, isEligible: true,
      snapshot: { ...applicationSnapshot(student), roleTitle: selectedRole.title, driveTitle: demo.drive.title, compensation: selectedRole.compensation, recruitmentStages: demo.drive.stages }, history: [{ title: "Application submitted", message: "Synthetic preview application", status: "APPLIED" }] });
  }
  await Company.updateOne({ _id: companyId }, { $set: { totalApplicants: 4 } });
  if (process.argv.includes("--reports")) {
    // More than one page, using only the disposable database created above.
    for (let index = 4; index < 28; index++) {
      const student = await Student.create({ ...fixture.student, _id: new mongoose.Types.ObjectId(), name: `Demo Candidate ${String(index).padStart(2, "0")}`, email: `talent${index}@example.invalid`, course: index % 3 ? "B.Tech" : "MBA", branch: index % 3 ? "CSE" : "FINANCE", passingYear: index % 2 ? 2027 : 2028, resume: undefined });
      const app = await Application.create({ student: student._id, company: companyId, drive: demo.drive._id, role: demo.roles[0]._id, snapshot: { ...applicationSnapshot(student), roleTitle: "Software Engineer" }, status: "APPLIED", workflowVersion: 5,
        ...(index === 27 ? { requests: [{ kind: "WITHDRAWAL", reason: "I accepted another opportunity", status: "PENDING" }] } : {}),
      });
      if (index === 4) { await Application.updateOne({ _id: app._id }, { $set: { status: "PLACED", "offer.status": "ACCEPTED", "offer.compensationDetails": "6 LPA" } }); await Student.updateOne({ _id: student._id }, { $set: { placementStatus: "PLACED" } }); }
    }
    for (let index = 1; index <= 23; index++) {
      const extraId = await createPublishing(driveSchema.parse({ companyName: `Pagination Demo ${String(index).padStart(2, "0")}`, title: "Graduate drive", description: "Synthetic pagination check", registrationDeadline: new Date(Date.now() + 86400000).toISOString(), roles: [{ ...role, resumeRequired: false }], stages: demo.drive.stages.map(({ key, name, kind }) => ({ key, name, kind })) }), fixture.adminId);
      await changePublishingStatus(extraId, { status: "PUBLISHED", revision: 0 }, fixture.adminId);
      const extra = await getPublishing(extraId, await Admin.findById(fixture.adminId));
      await Application.create({ student: fixture.studentId, company: extraId, drive: extra.drive._id, role: extra.roles[0]._id, snapshot: { ...applicationSnapshot(await Student.findById(fixture.studentId)), roleTitle: role.title }, status: "APPLIED", workflowVersion: 5 });
    }
  }
  // Attendance: one student for each status, only in the disposable database.
  const { saveAttendance } = await import("../services/attendanceService.js"), { blockStudents } = await import("../services/participationService.js"), { default: ParticipationRule } = await import("../models/ParticipationRule.js");
  await ParticipationRule.create({ _id: "college" });
  const team = await Admin.findById(fixture.adminId), people = await Student.find({ _id: { $ne: newStudent._id } }).sort({ _id: 1 }).limit(4);
  for (const [index, name] of ["Northwind Labs", "Helio Systems", "Quanta Foods"].entries()) {
    const id = await createPublishing(driveSchema.parse({ companyName: name, title: "Campus drive", description: "A disposable drive for testing attendance.", registrationDeadline: new Date(Date.now() + 86400000 * (index + 3)).toISOString(), roles: [{ ...role, resumeRequired: false }], stages: demo.drive.stages.map(({ key, name, kind }) => ({ key, name, kind })) }), fixture.adminId);
    await changePublishingStatus(id, { status: "PUBLISHED", revision: 0 }, fixture.adminId);
    const drive = await getPublishing(id, team), apps = [];
    for (const person of people) apps.push(await Application.create({ student: person._id, company: id, drive: drive.drive._id, role: drive.roles[0]._id, snapshot: { ...applicationSnapshot(person), roleTitle: role.title }, status: "APPLIED", currentStageKey: "applied", currentStageName: "Applied", workflowVersion: 5 }));
    const missing = apps.filter((_, person) => person === 1 || person === 2 ? true : person === 0 ? index < 2 : false);
    await saveAttendance(team, id, [{ round: "ppt", mark: "ABSENT", applications: missing.map(app => String(app._id)) }, { round: "ppt", mark: "PRESENT", applications: apps.filter(app => !missing.includes(app)).map(app => String(app._id)) }]);
  }
  await blockStudents(team, { students: [String(people[2]._id)], reason: "Missed three company talks", kind: "DRIVES", drives: 5 });
  // A second batch: its own students, one drive only for it, and people who have not signed in yet.
  const juniors = [];
  for (const [index, branch] of ["CSE", "CSE", "IT", "ECE", "MECHANICAL", "IT"].entries()) {
    juniors.push(await Student.create({ ...fixture.student, _id: new mongoose.Types.ObjectId(), name: `Junior Candidate ${index + 1}`, email: `junior${index}@example.invalid`, enrollmentNo: `J${100 + index}`, course: "B.Tech", branch, passingYear: 2028, resume: undefined }));
    await ApprovedStudent.create({ email: `junior${index}@example.invalid`, passingYear: 2028 });
  }
  await ApprovedStudent.create([1, 2, 3].map(index => ({ email: `waiting${index}@example.invalid`, passingYear: 2028 })));
  const internship = await createPublishing(driveSchema.parse({ companyName: "Aster Bank", title: "Summer internship", description: "A disposable drive for the next batch.", registrationDeadline: new Date(Date.now() + 86400000 * 9).toISOString(), roles: [{ ...role, title: "Summer Intern", jobType: "Internship", resumeRequired: false, eligibility: { ...role.eligibility, allowedBranches: ["CSE", "IT", "ECE"], passingYears: [2028] } }], stages: demo.drive.stages.map(({ key, name, kind }) => ({ key, name, kind })) }), fixture.adminId);
  await changePublishingStatus(internship, { status: "PUBLISHED", revision: 0 }, fixture.adminId);
  const intern = await getPublishing(internship, team);
  for (const student of juniors.slice(0, 4)) await Application.create({ student: student._id, company: internship, drive: intern.drive._id, role: intern.roles[0]._id, snapshot: { ...applicationSnapshot(student), roleTitle: "Summer Intern" }, status: "APPLIED", currentStageKey: "applied", currentStageName: "Applied", workflowVersion: 5 });
  const { createSession } = await import("../services/authService.js");
  const { setAuthCookies } = await import("../config/cookie.js");
  const { createApp } = await import("../app.js");
  const app = express();
  // Synthetic documents stay in memory; this preview never contacts S3.
  const { documentStorage } = await import("../services/driveDocumentService.js");
  const documents = new Map();
  documentStorage.upload = async file => { const key = randomUUID(); documents.set(key, file); return { key }; };
  documentStorage.remove = async key => { documents.delete(key); };
  documentStorage.sign = async key => `http://localhost:9107/__documents/${encodeURIComponent(key)}`;
  const { default: OffCampus } = await import("../models/OffCampus.js"), later = days => new Date(Date.now() + days * 86400000);
  await OffCampus.create([
    { company: "Lumen Retail", link: "https://www.linkedin.com/jobs/view/1", role: "Graduate Trainee", package: "7 LPA", lastDate: later(9), audience: { years: [2027] } },
    { company: "Cedar Analytics", link: "https://careers.example.com/data", role: "Data Analyst", package: "9 LPA", lastDate: later(3), audience: { courses: ["B.Tech"], branches: ["CSE", "IT"], years: [2027] }, details: "Freshers only. Keep your resume, marksheets and a photo ready before you start.\nThe form takes about ten minutes and cannot be saved halfway. The company emails shortlisted candidates directly." },
    { company: "Marigold Hotels", link: "https://jobs.example.org", details: "Walk-in interviews every Saturday." },
    { company: "Tidewater Systems", link: "https://example.net/careers", role: "Embedded Engineer", package: "11 LPA", lastDate: later(20), audience: { branches: ["ECE"] } },
    { company: "Juniper Foods", link: "https://example.com/intern", role: "Summer Intern", package: "₹25,000 per month", audience: { years: [2028] } },
    { company: "Old Harbour", link: "https://example.com/old", role: "Clerk", lastDate: later(-4) },
  ].map((item, index) => ({ ...item, createdBy: fixture.adminId, createdAt: later(-index / 24) })));
  // Placed students with drawn portraits; photos chosen in the preview stay in memory too.
  const { photoStorage } = await import("../services/placedService.js"), { default: PlacedStudent } = await import("../models/PlacedStudent.js");
  const keepPhoto = file => { const key = randomUUID(); documents.set(key, file); return { url: `http://localhost:9107/__documents/${key}`, publicId: key }; };
  photoStorage.upload = async file => keepPhoto(file);
  photoStorage.remove = async key => { documents.delete(key); };
  const portrait = (back, skin, hair, shirt) => keepPhoto({ mimetype: "image/svg+xml", buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="${back}"/><path d="M30 200c0-42 30-62 70-62s70 20 70 62z" fill="${shirt}"/><rect x="84" y="112" width="32" height="40" rx="14" fill="${skin}"/><ellipse cx="100" cy="86" rx="36" ry="42" fill="${skin}"/><path d="M60 86c-4-40 18-56 42-56 26 0 44 18 38 56-6-18-14-26-26-28-18 4-40 2-54 28z" fill="${hair}"/></svg>`) });
  for (const [index, [name, branch, company, pay, look]] of [["Sample Student A", "CSE", "Northwind Labs", "12 LPA", ["#dfe8d8", "#c98f6b", "#2b211c", "#3f7f5c"]], ["Sample Student B", "ECE", "Helio Systems", "9.5 LPA", ["#f6e3cf", "#e0ac86", "#4a2f22", "#cf6a4a"]], ["Sample Student C", "MECHANICAL", "Quanta Foods", "₹8 LPA", ["#e6e0f5", "#a9714f", "#1d1815", "#7b63c4"]],
    ["Sample Student D", "IT", "Aster Bank", "14 LPA"], ["Sample Student E", "CSE", "Borealis Cloud Technologies India", "24 LPA", ["#f7dfe6", "#d79a78", "#33231d", "#c65b85"]], ["Sample Student F", "CIVIL", "Meridian Works", "7 LPA", ["#f3ead0", "#b77d58", "#221a16", "#b98a2e"]], ["Sample Student G", "CSE", "Northwind Labs", "12 LPA"]].entries())
    await PlacedStudent.create({ name, branch, company, package: pay, passingYear: index < 5 ? 2027 : 2026, ...(look ? { photo: portrait(...look) } : {}), addedBy: fixture.adminId, createdAt: new Date(Date.now() - index * 60000) });
  const accepted = await Application.findOne({ student: people[3]._id }).sort({ _id: -1 });
  await Application.updateOne({ _id: accepted._id }, { $set: { status: "PLACED", "offer.status": "ACCEPTED", "offer.compensationDetails": "CTC 6 LPA plus joining bonus" } });
  app.get("/__emails", async (req, res) => {
    const { runDailyEmail } = await import("../services/dailyEmailService.js"), { flushEmails } = await import("../services/emailService.js");
    await runDailyEmail(); await flushEmails();
    res.json(emails.map(({ to, subject }, index) => ({ to, subject, view: `/__emails/${index}` })));
  });
  app.get("/__emails/:index", (req, res) => { const email = emails[req.params.index]; if (!email) return res.status(404).send("No such email"); res.type("html").send(email.html); });
  app.get("/__documents/:key", (req, res) => {
    const file = documents.get(req.params.key);
    if (!file) return res.status(404).send("Synthetic document not found");
    res.type(file.mimetype).send(file.buffer);
  });
  app.get("/__fixture/:kind", async (req, res) => {
    const user = req.params.kind === "admin" ? await Admin.findById(fixture.adminId)
      : req.params.kind === "limited-admin" ? await Admin.findById(limitedAdmin._id)
      : await Student.findById(req.params.kind === "new-student" ? newStudent._id : req.params.kind === "blocked-student" ? people[2]._id : fixture.studentId);
    setAuthCookies(res, await createSession(user));
    res.redirect(process.env.CLIENT_URL);
  });
  app.use((req, res, next) => {
    const cloudRequest = req.path.startsWith("/api/v1/upload/") && (req.method !== "GET" || req.path.includes("/view"));
    if (cloudRequest || req.path === "/api/auth/google") return res.status(501).json({ message: "Cloud uploads and Google sign-in are disabled in the synthetic preview" });
    next();
  });
  app.use(createApp({ rateLimit: false }));
  api = await new Promise((resolve, reject) => {
    const server = app.listen(9107, "127.0.0.1", () => resolve(server));
    server.once("error", reject);
  });
  process.chdir(`${root}/frontend`);
  const { createServer } = await import("../../frontend/node_modules/vite/dist/node/index.js");
  vite = await createServer({
    root: `${root}/frontend`, envDir: false,
    plugins: [{ name: "synthetic-google", enforce: "pre",
      resolveId(id) { if (id === "@react-oauth/google") return "\0synthetic-google"; },
      load(id) { if (id === "\0synthetic-google") return "import { createElement } from 'react'; export const GoogleOAuthProvider = ({children}) => children; export const GoogleLogin = () => createElement('span', null, 'Google sign-in disabled in synthetic preview');"; },
    }],
    server: { host: "127.0.0.1", port: 5187, strictPort: true },
  });
  await vite.listen();
  console.log("Synthetic preview only — all changes are discarded on exit.\nSuper Admin: http://localhost:9107/__fixture/admin\nRead-only Admin: http://localhost:9107/__fixture/limited-admin\nStudent: http://localhost:9107/__fixture/student\nFirst-time student: http://localhost:9107/__fixture/new-student\nBlocked student: http://localhost:9107/__fixture/blocked-student\nPress Ctrl+C to stop and remove the temporary database.");
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop().then(() => process.exit(0)));
} catch (error) { console.error(error.message); await stop(); process.exitCode = 1; }
