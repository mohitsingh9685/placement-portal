import express from "express";
import { isStaffRole } from "../config/permissions.js";
import { protect, requirePermission } from "../middleware/authMiddleware.js";
import validate, { validateObjectId } from "../middleware/validateMiddleware.js";
import { addOffCampus, listOffCampus, removeOffCampus, updateOffCampus } from "../services/offCampusService.js";
import { editOffCampusSchema, offCampusListSchema, offCampusSchema } from "../validators/offCampusValidator.js";

// Off-campus companies: the placement team posts a link, students apply outside the portal.
const router = express.Router();
router.param("entryId", validateObjectId);
router.use(protect, (req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
const wrap = (fn, status = 200) => async (req, res, next) => { try { res.status(status).json(await fn(req)); } catch (error) { next(error); } };
const manage = requirePermission("companies.manage");

router.get("/", wrap(req => listOffCampus(offCampusListSchema.parse(req.query), req.user, isStaffRole(req.user.role))));
router.post("/", manage, validate(offCampusSchema), wrap(req => addOffCampus(req.user, req.body), 201));
router.put("/:entryId", manage, validate(editOffCampusSchema), wrap(req => updateOffCampus(req.user, req.params.entryId, req.body)));
router.delete("/:entryId", manage, wrap(req => removeOffCampus(req.user, req.params.entryId)));
export default router;
