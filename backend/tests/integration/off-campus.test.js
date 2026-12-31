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
const { setupStage4 } = await import("../../migrations/stage4.js");
const { setupStage5 } = await import("../../migrations/stage5.js");
const { createSession } = await import("../../services/authService.js");
const models = {};
for (const name of ["Admin", "Student", "AuditLog", "OffCampus"]) models[name] = (await import(`../../models/${name}.js`)).default;
const { Admin, Student, AuditLog, OffCampus } = models;
const dbName = `placement_offcampus_test_${randomUUID().replaceAll("-", "")}`;
let db, fixture, server, base, adminCookie, studentCookie;
const cookieFor = async account => { const tokens = await createSession(account); return `accessToken=${tokens.accessToken}; refreshToken=${tokens.refreshToken}`; };
before(async () => {
  await mongoose.connect(uri, { dbName, autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 }); db = mongoose.connection.db;
  server = createApp({ rateLimit: false }).listen(0, "127.0.0.1"); await once(server, "listening"); base = `http://127.0.0.1:${server.address().port}`;
  await db.dropDatabase(); fixture = await seedLegacyFixture(db); await applyStage2(mongoose.connection); await setupStage4(mongoose.connection, { apply: true }); await setupStage5(mongoose.connection, { apply: true });
  await Admin.updateOne({ _id: fixture.adminId }, { $set: { permissions: ["companies.manage"] } });
  await Student.updateOne({ _id: fixture.studentId }, { $set: { passingYear: 2027, course: "B.Tech", branch: "CSE" } });
  adminCookie = await cookieFor(await Admin.findById(fixture.adminId)); studentCookie = await cookieFor(await Student.findById(fixture.studentId));
});
after(async () => {
  server?.closeAllConnections(); if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.name === dbName && dbName.startsWith("placement_offcampus_test_")) await db.dropDatabase();
  await mongoose.disconnect();
});
beforeEach(() => OffCampus.deleteMany({}));
async function request(path = "", { cookie = adminCookie, method = "GET", body } = {}) {
  const response = await fetch(`${base}/api/off-campus${path}`, { method, headers: { Origin: process.env.CLIENT_URL, Cookie: cookie, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  return { status: response.status, body: await response.json() };
}
const post = body => request("", { method: "POST", body: { company: "Northwind", link: "https://northwind.example.com/jobs", ...body } });
const seen = async (query = "", cookie = studentCookie) => (await request(query, { cookie })).body.entries.map(entry => entry.company);
const day = offset => new Date(Date.now() + offset * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

test("students see only open companies for their course, branch and batch, without staff fields", async () => {
  assert.equal((await post({ role: "Analyst", package: "8 LPA", lastDate: day(0) })).status, 201);
  await post({ company: "Mine", audience: { courses: ["B.Tech"], branches: ["CSE", "IT"], years: [2027] } });
  await post({ company: "Other branch", audience: { branches: ["ECE"] } }); await post({ company: "Other batch", audience: { years: [2028] } }); await post({ company: "Over", lastDate: day(-1) });
  assert.deepEqual(await seen(), ["Mine", "Northwind"]); assert.deepEqual(await seen("?show=ENDED"), ["Mine", "Northwind"]); assert.deepEqual(await seen("?search=analyst"), ["Northwind"]);
  assert.deepEqual(Object.keys((await request("", { cookie: studentCookie })).body.entries[0]).sort(), ["_id", "company", "createdAt", "details", "lastDate", "link", "package", "role"]);
  assert.deepEqual(await seen("", adminCookie), ["Other batch", "Other branch", "Mine", "Northwind"]); assert.deepEqual(await seen("?show=ENDED", adminCookie), ["Over"]);
  assert.deepEqual(await seen("?passingYear=2028", adminCookie), ["Other batch", "Other branch", "Northwind"]);
});

test("only a full web link is accepted", async () => {
  for (const link of ["javascript:alert(1)", "northwind", "ftp://files.example.com", "", "https://", "https://nodot"]) assert.equal((await post({ link })).status, 400, link);
  for (const link of ["https://www.linkedin.com/jobs/view/123?ref=a", "http://careers.example.co.in"]) assert.equal((await post({ link })).status, 201, link);
  assert.equal((await post({ company: " " })).status, 400); assert.equal((await post({ lastDate: "31/12/2026" })).status, 400); assert.equal((await post({ audience: { branches: ["MAGIC"] } })).status, 400);
});

test("the team edits and deletes; outdated edits and students are refused, and the log names the company", async () => {
  const { _id } = (await post({ lastDate: day(3) })).body, edit = { company: "Northwind Labs", link: "https://northwind.example.com", revision: 0 };
  assert.equal((await request(`/${_id}`, { method: "PUT", body: edit })).status, 200); assert.equal((await request(`/${_id}`, { method: "PUT", body: edit })).status, 409);
  const saved = await OffCampus.findById(_id); assert.equal(saved.company, "Northwind Labs"); assert.equal(saved.lastDate, null); assert.equal(saved.revision, 1);
  for (const [path, method] of [["", "POST"], [`/${_id}`, "PUT"], [`/${_id}`, "DELETE"]]) assert.equal((await request(path, { method, cookie: studentCookie, body: edit })).status, 403);
  assert.equal((await request(`/${_id}`, { method: "DELETE" })).status, 200); assert.equal((await request(`/${_id}`, { method: "DELETE" })).status, 404); assert.equal((await request(`/${_id}`, { method: "PUT", body: edit })).status, 404);
  const { describeAdminActivity } = await import("../../services/adminActivityService.js"), logs = await AuditLog.find({ target: String(_id) }).sort({ _id: 1 }).lean();
  assert.deepEqual(logs.map(log => describeAdminActivity(log)), ["Added Northwind to off-campus", "Updated Northwind Labs in off-campus", "Removed Northwind Labs from off-campus"]);
});
