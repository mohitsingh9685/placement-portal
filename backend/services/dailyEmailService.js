import Student from "../models/Student.js";
import ApprovedStudent from "../models/ApprovedStudent.js";
import Application from "../models/Application.js";
import Company from "../models/Company.js";
import Drive from "../models/Drive.js";
import JobRole from "../models/JobRole.js";
import Notification from "../models/Notification.js";
import EmailMessage from "../models/EmailMessage.js";
import EmailRun from "../models/EmailRun.js";
import { emailConfig } from "../config/email.js";
import { eligibilityChecks } from "./applicationService.js";
import { inAudience } from "./audienceService.js";
import { blockRestriction, blockStates } from "./participationService.js";
import { getPlacementPolicy, placementRestriction } from "./offerService.js";

const HOUR = 3600000, DAY = 24 * HOUR, ZONE = "Asia/Kolkata", MOST = 8;
const dayOf = date => date.toLocaleDateString("en-CA", { timeZone: ZONE });
const time = date => date.toLocaleTimeString("en-IN", { timeZone: ZONE, hour: "numeric", minute: "2-digit" });
const date = value => value.toLocaleDateString("en-IN", { timeZone: ZONE, day: "numeric", month: "short" });
const section = (title, items) => items.length ? [{ title, items: items.slice(0, MOST), ...(items.length > MOST ? { more: items.length - MOST } : {}) }] : [];

// What one student should hear about today. Returns null when there is nothing, so nobody gets an empty email.
export function dailyContent(student, { drives, fresh, updates, applied, policy, block, now }) {
  const off = student.emailOff || [], today = dayOf(now), tomorrow = dayOf(new Date(now.getTime() + DAY));
  const mine = off.includes("drives") ? [] : drives.filter(drive => !applied.has(String(drive._id)) && !placementRestriction(student, drive, policy) && !blockRestriction(block, drive) && drive.roles.some(role => eligibilityChecks(student, role.eligibility || {}).every(check => check.passed)));
  const item = (drive, detail) => ({ title: drive.companyName, detail: `${drive.roles.length > 1 ? `${drive.roles.length} roles` : drive.roles[0].title}\n${detail}`, path: `/student/company/${drive.company}` });
  const due = drive => drive.registrationDeadline && [today, tomorrow].includes(dayOf(drive.registrationDeadline));
  const word = drive => dayOf(drive.registrationDeadline) === today ? "today" : "tomorrow";
  const closing = mine.filter(due).sort((a, b) => a.registrationDeadline - b.registrationDeadline), opened = mine.filter(drive => fresh.has(String(drive.company)) && !due(drive));
  const news = off.includes("notices") ? [] : updates.filter(update => inAudience(student, update.audience));
  if (!closing.length && !opened.length && !news.length) return null;
  const subject = closing.length === 1 ? `${closing[0].companyName} closes ${word(closing[0])}` : closing.length ? `${closing.length} drives close soon`
    : opened.length === 1 ? `New drive: ${opened[0].companyName}` : opened.length ? `${opened.length} new drives for you` : "News from your placement team";
  return { urgent: closing.length > 0, content: { subject, heading: subject, sections: [
    ...section("Closing soon", closing.map(drive => item(drive, `Closes ${word(drive)}, ${time(drive.registrationDeadline)}`))),
    ...section("New drives you can apply to", opened.map(drive => item(drive, drive.registrationDeadline ? `Apply by ${date(drive.registrationDeadline)}` : "Open now"))),
    ...section("Notices and events", news.map(update => { const [title, ...rest] = update.message.split("\n"); return { title, detail: [...(update.kind === "EVENT" ? [update.title] : []), ...rest].join("\n"), path: "/calendar" }; })),
  ], link: mine.length ? { label: "See your drives", path: "/drives" } : { label: "Open Placemint", path: "/calendar" } } };
}

async function openDrives(now) {
  const drives = await Drive.find({ status: "PUBLISHED", $or: [{ registrationDeadline: null }, { registrationDeadline: { $gt: now } }] }).select("company registrationDeadline dreamOpportunity publishedAt createdAt").lean(), ids = drives.map(drive => drive._id);
  const [roles, companies] = await Promise.all([
    JobRole.find({ drive: { $in: ids }, isActive: true, finalizedStages: { $ne: "applied" } }).select("drive title eligibility").lean(),
    Company.find({ _id: { $in: drives.map(drive => drive.company) } }).select("companyName").lean(),
  ]);
  const names = new Map(companies.map(company => [String(company._id), company.companyName]));
  return drives.map(drive => ({ ...drive, companyName: names.get(String(drive.company)) || "Placement drive", roles: roles.filter(role => String(role.drive) === String(drive._id)) })).filter(drive => drive.roles.length);
}

// Queues at most one email for each student and day. Running it again on the same day adds nothing new.
export async function runDailyEmail(now = new Date()) {
  const config = emailConfig(), day = dayOf(now);
  if (!config.enabled) return { enabled: false, day, queued: 0 };
  const mode = config.onlyTo ? "TEST" : "LIVE", _id = `${mode.toLowerCase()}:${day}`;
  const last = await EmailRun.findOne({ mode, _id: { $ne: _id } }).sort({ through: -1 }).lean();
  // Start where the last run stopped, but never dig up old news after a long pause.
  const from = new Date(Math.max(last ? last.through.getTime() : now.getTime() - DAY, now.getTime() - 3 * DAY));
  // The last minute is left for next time: a change may still be saving.
  await EmailRun.updateOne({ _id }, { $setOnInsert: { mode, from, through: new Date(now.getTime() - 60000) } }, { upsert: true });
  const run = await EmailRun.findById(_id).lean();
  if (run.finishedAt) return { enabled: true, day, queued: run.queued, alreadyDone: true };

  const [drives, broadcasts, policy, approved, blocks] = await Promise.all([openDrives(now),
    Notification.find({ recipient: null, kind: { $in: ["DRIVE_PUBLISHED", "NOTICE", "EVENT"] }, createdAt: { $gt: run.from, $lte: run.through }, $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }).sort({ createdAt: -1 }).lean(),
    getPlacementPolicy(), ApprovedStudent.distinct("email", { role: "student", isActive: { $ne: false } }), blockStates()]);
  const fresh = new Set(broadcasts.filter(item => item.kind === "DRIVE_PUBLISHED").map(item => String(item.company))), seen = new Set();
  // An event changed twice in a day is listed once, as it is now.
  const updates = broadcasts.filter(item => item.kind !== "DRIVE_PUBLISHED" && !seen.has(String(item.event || item.notice)) && seen.add(String(item.event || item.notice)));
  const appliedTo = new Map();
  for (const { student, drive } of await Application.find({ drive: { $in: drives.map(item => item._id) } }).select("student drive").lean()) appliedTo.set(String(student), (appliedTo.get(String(student)) || new Set()).add(String(drive)));
  const allowed = new Set(config.onlyTo ? approved.filter(email => config.onlyTo.has(email)) : approved);

  let batch = [];
  const save = async () => { if (batch.length) await EmailMessage.bulkWrite(batch, { ordered: false }); batch = []; };
  for await (const student of Student.find({ role: "student", ...(config.onlyTo ? { email: { $in: [...config.onlyTo] } } : {}) }).select("-resume -projects -refreshToken -profilePicture").lean().cursor()) {
    if (!allowed.has(student.email)) continue;
    const daily = dailyContent(student, { drives, fresh, updates, applied: appliedTo.get(String(student._id)) || new Set(), policy, block: blocks.get(String(student._id)), now });
    if (!daily) continue;
    batch.push({ updateOne: { filter: { _id: `d:${day}:${student._id}` }, update: { $setOnInsert: { student: student._id, topic: "daily", priority: daily.urgent ? 1 : 2, content: daily.content, state: "PENDING", attempts: 0, nextAttemptAt: now, giveUpAt: new Date(now.getTime() + 20 * HOUR), createdAt: now } }, upsert: true } });
    if (batch.length === 500) await save();
  }
  await save();
  const queued = await EmailMessage.countDocuments({ _id: { $regex: `^d:${day}:` } });
  await EmailRun.updateOne({ _id }, { $set: { finishedAt: new Date(), queued } });
  return { enabled: true, day, queued };
}
