import express from "express";
import { protect, isAdmin, requirePermission } from "../middleware/authMiddleware.js";
import validate, { validateObjectId } from "../middleware/validateMiddleware.js";
import { listBatches } from "../services/batchService.js";
import { assignQuery, getQuery, listQueries, queryHandlers, respondToQuery } from "../services/queryService.js";
import { adminCalendar, adminNotices, createEvent, createNotice, deleteEvent, deleteNotice, updateEvent, updateNotice } from "../services/campusService.js";
import { assignSchema, calendarSchema, editEventSchema, editNoticeSchema, eventSchema, noticeListSchema, noticeSchema, queryListSchema, respondSchema } from "../validators/supportValidator.js";

// Student queries, notices and calendar events, as the placement team sees them.
const router = express.Router();
router.use(protect, isAdmin, (req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
for (const name of ["queryId", "noticeId", "eventId"]) router.param(name, validateObjectId);
const wrap = (fn, status = 200) => async (req, res, next) => { try { res.status(status).json(await fn(req) || { success: true }); } catch (error) { next(error); } };
const queries = requirePermission("queries.manage"), updates = requirePermission("updates.manage");

router.get("/batches", wrap(() => listBatches()));
router.get("/queries", queries, wrap(req => listQueries(req.user, queryListSchema.parse(req.query))));
router.get("/query-handlers", queries, wrap(() => queryHandlers()));
router.get("/queries/:queryId", queries, wrap(req => getQuery(req.params.queryId)));
router.post("/queries/:queryId/responses", queries, validate(respondSchema), wrap(req => respondToQuery(req.user, req.params.queryId, req.body)));
router.put("/queries/:queryId/assignee", queries, validate(assignSchema), wrap(req => assignQuery(req.user, req.params.queryId, req.body)));

router.get("/calendar", wrap(req => adminCalendar(calendarSchema.parse(req.query))));
router.post("/events", updates, validate(eventSchema), wrap(req => createEvent(req.user, req.body), 201));
router.put("/events/:eventId", updates, validate(editEventSchema), wrap(req => updateEvent(req.user, req.params.eventId, req.body)));
router.delete("/events/:eventId", updates, wrap(req => deleteEvent(req.user, req.params.eventId)));

router.get("/notices", wrap(req => adminNotices(noticeListSchema.parse(req.query))));
router.post("/notices", updates, validate(noticeSchema), wrap(req => createNotice(req.user, req.body), 201));
router.put("/notices/:noticeId", updates, validate(editNoticeSchema), wrap(req => updateNotice(req.user, req.params.noticeId, req.body)));
router.delete("/notices/:noticeId", updates, wrap(req => deleteNotice(req.user, req.params.noticeId)));
export default router;
