import { z } from "zod";
import { batch, paging } from "./listValidator.js";
import { audienceSchema } from "../services/audienceService.js";

const optional = (label, max) => z.string().trim().max(max, `Keep the ${label} within ${max.toLocaleString("en-IN")} characters`).default("");
const fields = {
  company: z.string({ error: "Company is required" }).trim().min(1, "Company is required").max(100, "Keep the company within 100 characters"),
  link: z.string({ error: "Link is required" }).trim().max(2000, "That link is too long").pipe(z.url({ protocol: /^https?$/, hostname: z.regexes.domain, error: "Enter a full link, such as https://company.com/careers" })),
  role: optional("role", 100), package: optional("package", 40), details: optional("details", 1000), audience: audienceSchema,
  lastDate: z.union([z.literal(""), z.iso.date()], { error: "Choose a valid last date" }).default("").transform(day => day ? new Date(`${day}T23:59:59.999+05:30`) : null),
};
export const offCampusListSchema = z.object({ ...paging, search: z.string().trim().max(100).default(""), show: z.enum(["", "ENDED"]).default(""), passingYear: batch }).strict();
export const offCampusSchema = z.object(fields).strict();
export const editOffCampusSchema = z.object({ ...fields, revision: z.number().int().min(0) }).strict();
