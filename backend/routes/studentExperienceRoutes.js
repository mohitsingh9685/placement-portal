import express from "express";
import { z } from "zod";
import { protect, isStudent } from "../middleware/authMiddleware.js";
import validate, { validateObjectId } from "../middleware/validateMiddleware.js";
import SavedOpportunity from "../models/SavedOpportunity.js";
import Notification from "../models/Notification.js";
import Student from "../models/Student.js";
import { EMAIL_TOPICS, emailConfig } from "../config/email.js";
import { getPublishing } from "../services/publishingService.js";
import { inbox, markNotificationsRead } from "../services/notificationService.js";
import { deleteQuery, editQuery, followUp, myQueries, myQuery, raiseQuery } from "../services/queryService.js";
import { studentStatus } from "../services/participationService.js";
import { studentCalendar, studentNotices } from "../services/campusService.js";
import { calendarSchema, editQuerySchema, followUpSchema, myQueriesSchema, pageSchema, raiseQuerySchema } from "../validators/supportValidator.js";
const router = express.Router();
router.use(protect, isStudent);
router.param("companyId", validateObjectId);
router.param("queryId", validateObjectId);
const wrap = fn => (req, res, next) => fn(req, res).catch(next);

router.get("/notifications", wrap(async (req, res) => {
  const query = z.object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(20).default(20),
    kind: z.enum(["ALL", ...Notification.schema.path("kind").enumValues]).default("ALL"),
    read: z.enum(["ALL", "UNREAD", "READ"]).default("ALL"),
  }).strict().parse(req.query);
  res.json(await inbox(req.user, query));
}));
router.post("/notifications/read", validate(z.object({ id: z.string().regex(/^[a-f0-9]{64}$/).optional(), before: z.string().datetime().optional() }).strict().refine(v => Boolean(v.id) !== Boolean(v.before), "Choose one notification or a read-through date")), wrap(async (req, res) => {
  await markNotificationsRead(req.user, req.body); res.json({ success: true });
}));
const emailAlerts = (user, off = []) => ({ enabled: emailConfig().enabled, email: user.email, topics: Object.fromEntries(EMAIL_TOPICS.map(topic => [topic, !off.includes(topic)])) });
router.get("/email-alerts", (req, res) => { res.json(emailAlerts(req.user, req.user.emailOff)); });
router.put("/email-alerts", validate(z.object(Object.fromEntries(EMAIL_TOPICS.map(topic => [topic, z.boolean()]))).strict()), wrap(async (req, res) => {
  const off = EMAIL_TOPICS.filter(topic => !req.body[topic]);
  await Student.updateOne({ _id: req.user._id }, { $set: { emailOff: off } });
  res.json(emailAlerts(req.user, off));
}));
router.get("/status", wrap(async (req, res) => { res.set("Cache-Control", "no-store").json(await studentStatus(req.user._id)); }));
router.get("/saved", wrap(async (req, res) => {
  res.json({ saved: await SavedOpportunity.find({ student: req.user._id }).sort({ createdAt: -1 }).lean() });
}));
router.put("/saved/:companyId", validate(z.object({ remind: z.boolean().optional() }).strict()), wrap(async (req, res) => {
  await getPublishing(req.params.companyId, req.user);
  const _id = `${req.user._id}:${req.params.companyId}`;
  await SavedOpportunity.updateOne({ _id }, { $set: { student: req.user._id, company: req.params.companyId, ...(req.body.remind === undefined ? {} : { remind: req.body.remind }) } }, { upsert: true, setDefaultsOnInsert: true });
  if (req.body.remind === false) await Notification.deleteMany({ recipient: req.user._id, company: req.params.companyId, kind: "DEADLINE" });
  res.json({ saved: await SavedOpportunity.findById(_id).lean() });
}));
router.delete("/saved/:companyId", wrap(async (req, res) => {
  await SavedOpportunity.deleteOne({ _id: `${req.user._id}:${req.params.companyId}` });
  await Notification.deleteMany({ recipient: req.user._id, company: req.params.companyId, kind: "DEADLINE" });
  res.json({ success: true });
}));

router.get("/queries", wrap(async (req, res) => { res.json(await myQueries(req.user, myQueriesSchema.parse(req.query))); }));
router.post("/queries", validate(raiseQuerySchema), wrap(async (req, res) => { res.status(201).json(await raiseQuery(req.user, req.body)); }));
router.get("/queries/:queryId", wrap(async (req, res) => { res.json(await myQuery(req.user, req.params.queryId)); }));
router.put("/queries/:queryId", validate(editQuerySchema), wrap(async (req, res) => { res.json(await editQuery(req.user, req.params.queryId, req.body)); }));
router.delete("/queries/:queryId", wrap(async (req, res) => { await deleteQuery(req.user, req.params.queryId); res.json({ success: true }); }));
router.post("/queries/:queryId/replies", validate(followUpSchema), wrap(async (req, res) => { res.json(await followUp(req.user, req.params.queryId, req.body)); }));
router.get("/calendar", wrap(async (req, res) => { res.json(await studentCalendar(req.user, calendarSchema.parse(req.query))); }));
router.get("/notices", wrap(async (req, res) => { res.json(await studentNotices(req.user, pageSchema.parse(req.query))); }));
export default router;
