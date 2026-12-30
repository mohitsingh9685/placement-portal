import assert from "node:assert/strict";
import { test } from "node:test";
import { emailConfig } from "../config/email.js";
import { renderEmail } from "../services/emailTemplate.js";
import { sendWithBrevo } from "../services/emailService.js";
import { inAudience } from "../services/audienceService.js";

const full = { NODE_ENV: "production", BREVO_API_KEY: "synthetic-key", EMAIL_FROM: "Portal@College.example" };
test("email is off until it is fully set up", () => {
  assert.deepEqual(emailConfig({}), { enabled: false, problem: "" });
  assert.match(emailConfig({ ...full, EMAIL_FROM: "not-an-address" }).problem, /EMAIL_FROM/);
  assert.match(emailConfig({ ...full, EMAIL_DAILY_LIMIT: "many" }).problem, /EMAIL_DAILY_LIMIT/);
  const live = emailConfig(full);
  assert.equal(live.enabled, true); assert.equal(live.onlyTo, null); assert.equal(live.limit, 300); assert.deepEqual(live.from, { email: "portal@college.example", name: "Placemint" });
});
test("a developer's computer can only email the addresses it lists", () => {
  assert.equal(emailConfig({ ...full, NODE_ENV: "development" }).enabled, false);
  assert.equal(emailConfig({ ...full, NODE_ENV: undefined }).enabled, false);
  assert.deepEqual([...emailConfig({ ...full, NODE_ENV: "development", EMAIL_ONLY_TO: " Me@Example.invalid, broken" }).onlyTo], ["me@example.invalid"]);
  // A typing mistake must not open it up to everyone.
  assert.equal(emailConfig({ ...full, EMAIL_ONLY_TO: "broken" }).enabled, false);
});
test("emails escape what people typed and link to the portal", () => {
  const { subject, html, text } = renderEmail({ subject: "Reply:\r\n hello", heading: "<script>alert(1)</script>", message: "a < b\nnext", sections: [{ title: "Closing soon", items: [{ title: "A & B", detail: "today", path: "/student/company/1" }], more: 2 }], link: { label: "Open", path: "/drives" } }, { name: "Asha Rao", site: "https://portal.example/" });
  assert.equal(subject, "Reply: hello"); assert.equal(html.includes("<script>"), false); assert.match(html, /a &lt; b<br>next/); assert.match(html, /A &amp; B/);
  assert.match(html, /https:\/\/portal\.example\/student\/company\/1/); assert.match(html, /notifications\?emails=1/); assert.match(html, /and 2 more/);
  assert.match(text, /^Hi Asha,/); assert.match(text, /Open: https:\/\/portal\.example\/drives/);
});
test("each email-service answer leads to a safe next step", async () => {
  const send = reply => sendWithBrevo({ to: "a@example.invalid", subject: "s", html: "h", text: "t" }, emailConfig(full), reply), answer = (status, body = {}) => async () => new Response(JSON.stringify(body), { status });
  let sent; assert.equal(await send(async (url, options) => { sent = { url, ...options }; return new Response(JSON.stringify({ messageId: "m1" }), { status: 201 }); }), "m1");
  assert.equal(sent.url, "https://api.brevo.com/v3/smtp/email"); assert.equal(sent.headers["api-key"], "synthetic-key"); assert.deepEqual(JSON.parse(sent.body).to, [{ email: "a@example.invalid" }]);
  for (const [status, outcome] of [[400, "REJECTED"], [401, "PAUSE"], [402, "PAUSE"], [429, "PAUSE"], [503, "RETRY"]]) await assert.rejects(send(answer(status, { code: "bad", message: "a@example.invalid" })), error => error.outcome === outcome && !error.message.includes("@"));
  await assert.rejects(send(answer(401, { code: "unauthorized", message: "We have detected you are using an unrecognised IP address 192.0.2.1." })), error => error.outcome === "PAUSE" && /authorised_ips/.test(error.message));
  await assert.rejects(send(async () => { throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } }); }), { outcome: "RETRY" });
  await assert.rejects(send(async () => { throw new DOMException("timed out", "TimeoutError"); }), { outcome: "UNKNOWN" });
});
test("an audience list with no entries means everyone", () => {
  const student = { course: "B.Tech", branch: "CSE", passingYear: 2027 };
  assert.equal(inAudience(student, undefined), true); assert.equal(inAudience(student, { courses: [], branches: ["CSE"], years: [2027] }), true);
  assert.equal(inAudience(student, { branches: ["ECE"] }), false); assert.equal(inAudience({}, { branches: ["ECE"] }), false);
});
