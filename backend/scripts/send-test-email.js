import { emailConfig } from "../config/email.js";
import { sendWithBrevo } from "../services/emailService.js";
import { renderEmail } from "../services/emailTemplate.js";
// Sends one sample to check the key and sender. It does not touch the database.
const args = process.argv.slice(2), to = args[args.indexOf("--to") + 1], config = emailConfig({ ...process.env, EMAIL_ONLY_TO: to });
try {
  if (!args.includes("--to") || !to) throw new Error("Add --to with your own email address");
  if (!config.enabled) throw new Error(config.problem || "BREVO_API_KEY is not set");
  const id = await sendWithBrevo({ to: [...config.onlyTo][0], ...renderEmail({ subject: "Placemint test email", heading: "Email alerts work", message: "Your key and sender address are set up correctly.", link: { label: "Open Placemint", path: "/" } }, { site: process.env.CLIENT_URL || "http://localhost:5175" }) }, config);
  console.log("Accepted by Brevo", id);
} catch (error) { console.error(error.message); process.exitCode = 1; }
