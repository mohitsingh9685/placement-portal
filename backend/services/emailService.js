import EmailMessage from "../models/EmailMessage.js";
import Student from "../models/Student.js";
import ApprovedStudent from "../models/ApprovedStudent.js";
import { emailConfig } from "../config/email.js";
import { renderEmail } from "./emailTemplate.js";

const MINUTE = 60000, DAY = 86400000, RETRY_AFTER = [1, 5, 30, 120].map(minutes => minutes * MINUTE);
// `outcome` says what is safe to do next: REJECTED never works, RETRY was not sent, PAUSE affects every email,
// and UNKNOWN may have been sent, so repeating it could reach the student twice.
export class EmailError extends Error { constructor(outcome, message) { super(message); this.outcome = outcome; } }

export async function sendWithBrevo({ to, name, subject, html, text }, { key, from }, request = fetch) {
  let response;
  try {
    response = await request("https://api.brevo.com/v3/smtp/email", { method: "POST", signal: AbortSignal.timeout(15000),
      headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender: from, to: [{ email: to, ...(name ? { name } : {}) }], subject, htmlContent: html, textContent: text }) });
  } catch (error) {
    throw new EmailError(["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED"].includes(error.cause?.code) ? "RETRY" : "UNKNOWN", "The email service did not answer");
  }
  const body = await response.json().catch(() => ({}));
  if (response.ok) return body.messageId || "";
  const outcome = [401, 402, 403, 429].includes(response.status) ? "PAUSE" : response.status >= 500 ? "RETRY" : "REJECTED";
  // Only the short code is kept: the full reply can repeat the student's address.
  throw new EmailError(outcome, `Email service answered ${response.status}${/^[a-z_]{1,40}$/i.test(body.code || "") ? ` ${body.code}` : ""}${/unrecogni[sz]ed ip/i.test(body.message || "") ? ". Brevo blocks this internet address: allow it at https://app.brevo.com/security/authorised_ips" : ""}`);
}

const finish = (id, state, fields = {}) => EmailMessage.updateOne({ _id: id }, { $set: { state, ...fields }, $unset: { lockedUntil: "" } });
async function recipient(message) {
  const student = await Student.findById(message.student).select("name email emailOff").lean();
  if (!student || !await ApprovedStudent.exists({ email: student.email, role: "student", isActive: { $ne: false } })) return { reason: "No portal access" };
  const off = student.emailOff || [], topics = message.topic === "daily" ? ["drives", "notices"] : [message.topic];
  return topics.every(topic => off.includes(topic)) ? { reason: "Switched off by the student" } : { student };
}

let running = null, pausedUntil = 0;
export const resumeEmails = () => { pausedUntil = 0; };
// Sends what is due, one at a time. Several servers may do this at once: each email is claimed by only one of them.
export function flushEmails(options) { return running ||= flush(options).finally(() => { running = null; }); }
async function flush({ now = () => new Date() } = {}) {
  const config = emailConfig(), result = { sent: 0, skipped: 0, failed: 0, waiting: false };
  if (!config.enabled || pausedUntil > now().getTime()) return result;
  const send = config.send || (email => sendWithBrevo(email, config));
  await EmailMessage.updateMany({ state: "SENDING", lockedUntil: { $lt: now() } }, { $set: { state: "FAILED", error: "Stopped while sending; not repeated in case it arrived" }, $unset: { lockedUntil: "" } });
  await EmailMessage.updateMany({ state: "PENDING", giveUpAt: { $lt: now() } }, { $set: { state: "SKIPPED", error: "Too old to be useful" } });
  // On a test computer, leave other students' emails for the live server.
  const mine = config.onlyTo ? { student: { $in: (await Student.find({ email: { $in: [...config.onlyTo] } }).select("_id").lean()).map(student => student._id) } } : {};
  let used = await EmailMessage.countDocuments({ sentAt: { $gt: new Date(now().getTime() - DAY) } });
  // A fifth of the daily allowance is kept for results and replies.
  const shared = Math.floor(config.limit * 0.8);
  for (;;) {
    if (used >= config.limit) { result.waiting = true; break; }
    const message = await EmailMessage.findOneAndUpdate({ ...mine, state: "PENDING", nextAttemptAt: { $lte: now() }, ...(used >= shared ? { priority: 0 } : {}) },
      { $set: { state: "SENDING", lockedUntil: new Date(now().getTime() + 5 * MINUTE) }, $inc: { attempts: 1 } }, { sort: { priority: 1, nextAttemptAt: 1, _id: 1 }, returnDocument: "after" }).lean();
    if (!message) break;
    const { student, reason } = await recipient(message);
    if (!student) { await finish(message._id, "SKIPPED", { error: reason }); result.skipped++; continue; }
    try {
      const providerId = await send({ to: student.email, name: student.name, ...renderEmail(message.content, { name: student.name, site: process.env.CLIENT_URL }) });
      await finish(message._id, "SENT", { sentAt: now(), providerId, error: "" });
      used++; result.sent++;
    } catch (error) {
      const outcome = error.outcome || "UNKNOWN", wait = RETRY_AFTER[message.attempts - 1];
      if (outcome === "PAUSE") {
        await EmailMessage.updateOne({ _id: message._id }, { $set: { state: "PENDING", error: error.message }, $inc: { attempts: -1 }, $unset: { lockedUntil: "" } });
        pausedUntil = now().getTime() + 15 * MINUTE; result.waiting = true;
        console.error("Email paused for 15 minutes:", error.message); break;
      }
      if (outcome === "RETRY" && wait) await finish(message._id, "PENDING", { nextAttemptAt: new Date(now().getTime() + wait), error: error.message });
      else { await finish(message._id, "FAILED", { error: error.message.slice(0, 200) }); result.failed++; console.error("Email not sent:", error.message.slice(0, 200)); }
    }
  }
  return result;
}

export function startEmailWorker() {
  const { enabled, problem, onlyTo } = emailConfig();
  console.log(enabled ? `Email alerts on${onlyTo ? ` for ${onlyTo.size} test address${onlyTo.size > 1 ? "es" : ""} only` : ""}` : `Email alerts off${problem ? `: ${problem}` : ""}`);
  if (!enabled) return;
  const run = () => flushEmails().catch(error => console.error("Email worker:", error.message));
  run(); setInterval(run, MINUTE).unref();
}
