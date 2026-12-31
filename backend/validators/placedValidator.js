import { z } from "zod";
import { objectId } from "./authValidator.js";
import { batch, paging } from "./listValidator.js";

const text = (label, max) => z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `Keep the ${label.toLowerCase()} within ${max} characters`);
const fields = { name: text("Name", 100), branch: text("Branch", 60), company: text("Company", 100), package: text("Package", 40),
  passingYear: z.union([z.literal("").transform(() => null), z.coerce.number().int().min(1950).max(2200)], { error: "Choose a batch" }).default(null) };
export const placedListSchema = z.object({ ...paging, search: z.string().trim().max(100).default(""), passingYear: batch }).strict();
// Sent as a form with an optional photo, so numbers and flags arrive as text.
export const placedSchema = z.object({ ...fields, application: objectId.optional() }).strict();
export const editPlacedSchema = z.object({ ...fields, revision: z.coerce.number().int().min(0), removePhoto: z.enum(["", "true"]).default("") }).strict();
