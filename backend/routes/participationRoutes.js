import express from "express";
import multer from "multer";
import rateLimit from "express-rate-limit";
import { protect, isSuperAdmin, requirePermission } from "../middleware/authMiddleware.js";
import validate, { validateObjectId } from "../middleware/validateMiddleware.js";
import uploadAdmission, { handleUpload } from "../middleware/uploadAdmission.js";
import { attendanceSheet, exportAttendance, readAttendance, saveAttendance } from "../services/attendanceService.js";
import { blockStudents, getRules, listStatus, studentStatus, unblockStudents, updateRules } from "../services/participationService.js";
import { readTable } from "../services/recruiterFiles.js";
import { blockSchema, markSchema, rulesSchema, sheetExportSchema, sheetSchema, statusListSchema, unblockSchema } from "../validators/participationValidator.js";
import ApiError from "../utils/ApiError.js";

// Attendance at each company, student status and blocks.
const router = express.Router();
for (const name of ["companyId", "studentId"]) router.param(name, validateObjectId);
router.use(protect, (req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
const wrap = (fn, status = 200) => async (req, res, next) => { try { res.status(status).json(await fn(req)); } catch (error) { next(error); } };
const manage = requirePermission("attendance.manage");
const importLimit = rateLimit({ message: { success: false, message: "Too many uploads. Wait a minute and try again." }, skip: req => req.app.locals.rateLimitEnabled === false, windowMs: 60000, limit: 12, keyGenerator: req => String(req.user._id), standardHeaders: true, legacyHeaders: false });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0, parts: 1 } }).single("file");

router.get("/companies/:companyId", manage, wrap(req => attendanceSheet(req.params.companyId, sheetSchema.parse(req.query))));
router.put("/companies/:companyId", manage, validate(markSchema), wrap(req => saveAttendance(req.user, req.params.companyId, req.body.changes)));
router.post("/companies/:companyId/export", manage, validate(sheetExportSchema), async (req, res, next) => {
  try {
    const { buffer, filename } = await exportAttendance(req.params.companyId, req.body);
    res.set("Content-Type", req.body.format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8");
    res.attachment(filename).send(buffer);
  } catch (error) { next(error); }
});
router.post("/companies/:companyId/import", manage, importLimit, uploadAdmission, (req, res, next) => upload(req, res, error => next(error ? new ApiError(400, "Upload one Excel or CSV file up to 2 MB.") : undefined)), handleUpload(async (req, res) => {
  if (!req.file) throw new ApiError(400, "Choose an Excel or CSV file.");
  res.json(await readAttendance(req.params.companyId, sheetSchema.parse(req.query), await readTable(req.file)));
}));

router.get("/rules", manage, wrap(() => getRules()));
router.put("/rules", isSuperAdmin, validate(rulesSchema), wrap(req => updateRules(req.body, req.user)));
router.post("/blocks", manage, validate(blockSchema), wrap(req => blockStudents(req.user, req.body), 201));
router.post("/unblocks", manage, validate(unblockSchema), wrap(req => unblockStudents(req.user, req.body)));
router.get("/students", manage, wrap(req => listStatus(statusListSchema.parse(req.query))));
router.get("/students/:studentId", manage, wrap(req => studentStatus(req.params.studentId, { staff: true })));
export default router;
