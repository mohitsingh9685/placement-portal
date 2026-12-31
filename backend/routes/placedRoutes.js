import express from "express";
import { isStaffRole } from "../config/permissions.js";
import { protect, requirePermission } from "../middleware/authMiddleware.js";
import { uploadPlacedPhotoMiddleware } from "../middleware/multer.middleware.js";
import uploadAdmission, { handleUpload } from "../middleware/uploadAdmission.js";
import { validateObjectId } from "../middleware/validateMiddleware.js";
import { addPlaced, listPlaced, removePlaced, suggestPlaced, updatePlaced } from "../services/placedService.js";
import ApiError from "../utils/ApiError.js";
import { editPlacedSchema, placedListSchema, placedSchema } from "../validators/placedValidator.js";

// Placed students: everyone signed in can see them, the placement team chooses them.
const router = express.Router();
router.param("placedId", validateObjectId);
router.use(protect, (req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
const manage = requirePermission("updates.manage");
const photo = [uploadAdmission, (req, res, next) => uploadPlacedPhotoMiddleware.single("photo")(req, res, error => next(!error ? undefined : new ApiError(400, error.code === "LIMIT_FILE_SIZE" ? "Choose a photo up to 5 MB." : "Choose one JPG, PNG or WEBP photo.")))];

router.get("/", async (req, res, next) => { try { res.json(await listPlaced(placedListSchema.parse(req.query), isStaffRole(req.user.role))); } catch (error) { next(error); } });
router.get("/suggestions", requirePermission("applications.view"), async (req, res, next) => { try { res.json(await suggestPlaced(placedListSchema.parse(req.query))); } catch (error) { next(error); } });
router.post("/", manage, ...photo, handleUpload(async (req, res) => { res.status(201).json(await addPlaced(req.user, placedSchema.parse({ ...req.body }), req.file)); }));
router.put("/:placedId", manage, ...photo, handleUpload(async (req, res) => { res.json(await updatePlaced(req.user, req.params.placedId, editPlacedSchema.parse({ ...req.body }), req.file)); }));
router.delete("/:placedId", manage, async (req, res, next) => { try { res.json(await removePlaced(req.user, req.params.placedId)); } catch (error) { next(error); } });
export default router;
