import { createHash, timingSafeEqual } from "node:crypto";
import express from "express";
import { runDailyEmail } from "../services/dailyEmailService.js";
import { flushEmails } from "../services/emailService.js";
const router = express.Router();
const digest = value => createHash("sha256").update(value).digest();

// Called once a day by a scheduler, which signs in with REMINDER_SECRET instead of an account.
router.post("/daily-email", async (req, res, next) => {
  try {
    const secret = process.env.REMINDER_SECRET || "", given = req.get("Authorization")?.match(/^Bearer\s+(\S+)$/)?.[1] || "";
    if (secret.length < 32) return res.status(503).json({ success: false, message: "The daily email is not set up" });
    if (!timingSafeEqual(digest(given), digest(secret))) return res.status(401).json({ success: false, message: "Not allowed" });
    const { enabled, ...result } = await runDailyEmail();
    if (!enabled) return res.status(503).json({ success: false, message: "Email alerts are off on this server" });
    res.status(202).json({ success: true, ...result });
    // Sending can take minutes, so the scheduler does not wait for it.
    flushEmails().catch(error => console.error("Email worker:", error.message));
  } catch (error) { next(error); }
});
export default router;
