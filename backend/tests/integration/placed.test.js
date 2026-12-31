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
const { photoStorage } = await import("../../services/placedService.js");
const models = {};
for (const name of ["Admin", "Student", "Application", "PlacedStudent", "AuditLog"]) models[name] = (await import(`../../models/${name}.js`)).default;
const { Admin, Student, Application, PlacedStudent, AuditLog } = models;
const dbName = `placement_placed_test_${randomUUID().replaceAll("-", "")}`;
let db, fixture, server, base, adminCookie, studentCookie, stored;
photoStorage.upload = async file => { const publicId = `photo-${stored.size + 1}-${file.originalname}`; stored.add(publicId); return { url: `https://photos.example.invalid/${publicId}`, publicId }; };
photoStorage.remove = async publicId => { stored.delete(publicId); };
before(async () => {
  await mongoose.connect(uri, { dbName, autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 }); db = mongoose.connection.db;
  server = createApp({ rateLimit: false }).listen(0, "127.0.0.1"); await once(server, "listening"); base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.closeAllConnections(); if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.name === dbName && dbName.startsWith("placement_placed_test_")) await db.dropDatabase();
  await mongoose.disconnect();
});
const cookieFor = async account => { const tokens = await createSession(account); return `accessToken=${tokens.accessToken}; refreshToken=${tokens.refreshToken}`; };
beforeEach(async () => {
  stored = new Set();
  await db.dropDatabase(); fixture = await seedLegacyFixture(db); await applyStage2(mongoose.connection); await setupStage4(mongoose.connection, { apply: true }); await setupStage5(mongoose.connection, { apply: true });
  await Admin.updateOne({ _id: fixture.adminId }, { $set: { permissions: ["applications.view", "offers.manage", "updates.manage"] } });
  await Student.updateOne({ _id: fixture.studentId }, { $set: { profilePicture: { url: "https://photos.example.invalid/profile", publicId: "" } } });
  adminCookie = await cookieFor(await Admin.findById(fixture.adminId)); studentCookie = await cookieFor(await Student.findById(fixture.studentId));
});
async function request(path = "", { cookie = adminCookie, method = "GET", form, body } = {}) {
  const response = await fetch(`${base}${path.startsWith("/api") ? path : `/api/placed${path}`}`, { method, headers: { Origin: process.env.CLIENT_URL, Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}) }, body: form || (body && JSON.stringify(body)) });
  return { status: response.status, body: await response.json() };
}
const details = { name: "Asha Example", branch: "CSE", company: "Northwind Labs", package: "12 LPA" };
function form(fields, photo) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, String(value));
  if (photo) data.set("photo", new File(["image"], photo.name || "face.png", { type: photo.type || "image/png" }));
  return data;
}
const add = (fields, photo) => request("", { method: "POST", form: form(fields, photo) });
const accept = () => Application.updateOne({ _id: fixture.applicationId }, { $set: { status: "PLACED", workflowVersion: 5, "offer.status": "ACCEPTED", "offer.compensationDetails": "CTC 12 LPA" } });

test("students see who the team adds, with no staff-only fields", async () => {
  assert.equal((await add(details, {})).status, 201);
  assert.equal((await add({ ...details, name: "Ravi Example", company: "Helio (India)" })).status, 201);
  const seen = await request("", { cookie: studentCookie });
  assert.equal(seen.status, 200); assert.equal(seen.body.total, 2);
  assert.deepEqual(Object.keys(seen.body.entries[0]).sort(), ["_id", "branch", "company", "name", "package", "photo"]);
  assert.deepEqual(seen.body.entries.map(entry => [entry.name, Boolean(entry.photo)]), [["Ravi Example", false], ["Asha Example", true]]);
  assert.deepEqual((await request("?search=helio%20(", { cookie: studentCookie })).body.entries.map(entry => entry.name), ["Ravi Example"]);
  assert.equal(await AuditLog.countDocuments({ action: "PLACED_STUDENT_ADDED" }), 2);
});

test("an accepted offer can be added once and follows the profile photo", async () => {
  assert.equal((await request("/suggestions")).body.total, 0);
  assert.equal((await add({ ...details, application: fixture.applicationId })).status, 409);
  await accept();
  const [suggestion] = (await request("/suggestions")).body.entries;
  assert.equal(String(suggestion.application), String(fixture.applicationId)); assert.equal(suggestion.compensation.description, "CTC 12 LPA"); assert.ok(suggestion.name && suggestion.company);
  const both = await Promise.all([add({ ...details, application: fixture.applicationId }), add({ ...details, application: fixture.applicationId })]);
  assert.equal(both.filter(result => result.status === 201).length, 1, JSON.stringify(both));
  assert.equal(await PlacedStudent.countDocuments(), 1);
  assert.equal((await request("/suggestions")).body.total, 0);
  await Student.updateOne({ _id: fixture.studentId }, { $set: { "profilePicture.url": "https://photos.example.invalid/newer" } });
  assert.equal((await request("", { cookie: studentCookie })).body.entries[0].photo, "https://photos.example.invalid/newer");
});

test("edits check the version and clean up replaced photos", async () => {
  const { body: { _id } } = await add(details, { name: "first.png" });
  const edit = (fields, photo) => request(`/${_id}`, { method: "PUT", form: form({ ...details, ...fields }, photo) });
  assert.equal((await edit({ revision: 0, package: "15 LPA" }, { name: "second.png" })).status, 200);
  assert.equal(stored.size, 1); assert.match([...stored][0], /second/);
  assert.equal((await edit({ revision: 0 }, { name: "stale.png" })).status, 409);
  assert.equal(stored.size, 1, "a rejected edit leaves no photo behind");
  assert.equal((await edit({ revision: 1, removePhoto: "true" })).status, 200);
  assert.equal(stored.size, 0);
  const [entry] = (await request()).body.entries;
  assert.deepEqual([entry.package, entry.photo, entry.ownPhoto, entry.revision], ["12 LPA", "", false, 2]);
  assert.equal((await request(`/${_id}`, { method: "DELETE" })).status, 200);
  assert.equal((await request(`/${_id}`, { method: "DELETE" })).status, 404);
});

test("missing details and wrong files are refused before anything is stored", async () => {
  assert.equal((await add({ ...details, package: " " }, {})).status, 400);
  assert.equal((await add(details, { name: "notes.pdf", type: "application/pdf" })).status, 400);
  assert.equal((await add({ ...details, extra: "x" })).status, 400);
  assert.equal(stored.size, 0); assert.equal(await PlacedStudent.countDocuments(), 0);
});

test("revoking the offer takes the student off the page", async () => {
  await accept();
  assert.equal((await add({ ...details, application: fixture.applicationId }, {})).status, 201);
  const { recruitmentRevision = 0 } = await Application.findById(fixture.applicationId);
  const revoked = await request(`/api/recruitment/applications/${fixture.applicationId}/offer`, { method: "POST", body: { action: "REVOKE", revision: recruitmentRevision, reason: "Company withdrew the offer" } });
  assert.equal(revoked.status, 200, JSON.stringify(revoked.body));
  assert.equal(await PlacedStudent.countDocuments(), 0); assert.equal(stored.size, 0);
});
