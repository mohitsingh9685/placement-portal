import { z } from "zod";

// What students can switch off. Personal topics are sent within minutes; the others share one daily email.
export const EMAIL_TOPICS = ["applications", "queries", "drives", "notices"];
const address = z.string().trim().toLowerCase().pipe(z.email());
const addresses = value => (value || "").split(",").map(item => address.safeParse(item)).filter(result => result.success).map(result => result.data);
let replacement = null;

// Tests and the synthetic preview send into memory; nothing leaves the machine.
export function replaceEmailSender(send, settings = {}) { replacement = send ? { enabled: true, send, onlyTo: null, limit: 300, problem: "", ...settings } : null; }

// Email stays off unless it is fully set up. Outside production it reaches only the addresses in EMAIL_ONLY_TO,
// because a developer's computer may be connected to a database with real students.
export function emailConfig(env = process.env) {
  if (replacement) return replacement;
  const off = problem => ({ enabled: false, problem });
  if (!env.BREVO_API_KEY?.trim()) return off("");
  const from = address.safeParse(env.EMAIL_FROM || "");
  if (!from.success) return off("EMAIL_FROM must be the sender address verified in Brevo");
  const onlyTo = addresses(env.EMAIL_ONLY_TO);
  if (env.EMAIL_ONLY_TO?.trim() && !onlyTo.length) return off("EMAIL_ONLY_TO has no valid address");
  if (env.NODE_ENV !== "production" && !onlyTo.length) return off("Set EMAIL_ONLY_TO to your own address to try email outside production");
  const limit = Number(env.EMAIL_DAILY_LIMIT || 300);
  if (!Number.isInteger(limit) || limit < 1) return off("EMAIL_DAILY_LIMIT must be a whole number");
  return { enabled: true, problem: "", key: env.BREVO_API_KEY.trim(), from: { email: from.data, name: env.EMAIL_FROM_NAME?.trim() || "Placemint" }, onlyTo: onlyTo.length ? new Set(onlyTo) : null, limit };
}
