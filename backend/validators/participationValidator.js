import { z } from "zod";
import { attendanceMarks } from "../models/Attendance.js";
import { objectId } from "./authValidator.js";
import { paging } from "./listValidator.js";

const DAY = 86400000, text = z.string().trim().max(100).default("");
const reason = z.string({ error: "Write a reason" }).trim().min(3, "Write a reason of at least 3 characters").max(500, "Keep the reason within 500 characters");
const students = z.array(objectId).min(1, "Choose at least one student").max(200, "Choose at most 200 students at a time").transform(ids => [...new Set(ids)]);
const count = (label, max) => z.number({ error: `Enter ${label}` }).int(`Enter ${label} as a whole number`).min(1, `Enter ${label} of 1 or more`).max(max, `Enter ${label} of ${max} or less`);

export const sheetSchema = z.object({ roleId: objectId.optional() }).strict();
export const sheetExportSchema = z.object({ roleId: objectId.optional(), format: z.enum(["xlsx", "csv"]).default("xlsx") }).strict();
// Cells are grouped by round and mark, so marking a whole company stays one small request.
export const markSchema = z.object({ changes: z.array(z.object({
  round: z.string().trim().min(1).max(100), mark: z.enum(["", ...attendanceMarks]), applications: z.array(objectId).min(1).max(5000),
}).strict()).min(1, "Nothing to save").max(80) }).strict().refine(({ changes }) => changes.reduce((sum, change) => sum + change.applications.length, 0) <= 20000, "Save at most 20,000 marks at a time");
export const statusListSchema = z.object({ ...paging, search: text, branch: text,
  passingYear: z.union([z.literal(""), z.coerce.number().int().min(1950).max(2200)]).default(""),
  status: z.enum(["", "CLEAR", "WARNING", "SUGGESTED", "BLOCKED"]).default(""),
}).strict();
export const rulesSchema = z.object({ revision: z.number().int().min(0), warnAt: count("the warning number", 50), suggestAt: count("the block number", 50), drives: count("the number of drives", 100) }).strict()
  .refine(rules => rules.warnAt < rules.suggestAt, "The warning must come before the block");
export const blockSchema = z.discriminatedUnion("kind", [
  z.object({ students, reason, kind: z.literal("DRIVES"), drives: count("the number of drives", 100) }).strict(),
  // The chosen day is included, in Indian time.
  z.object({ students, reason, kind: z.literal("UNTIL"), until: z.iso.date({ error: "Choose the last day of the block" }).transform(day => new Date(`${day}T23:59:59.999+05:30`))
    .refine(date => date > new Date(), "Choose today or a later day").refine(date => date < new Date(Date.now() + 1100 * DAY), "Choose a day within three years") }).strict(),
  z.object({ students, reason, kind: z.literal("MANUAL") }).strict(),
], { error: "Choose how long the block lasts" });
export const unblockSchema = z.object({ students, reason }).strict();
