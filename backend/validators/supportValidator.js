import { z } from "zod";
import { batch, paging } from "./listValidator.js";
import { objectId } from "./authValidator.js";
import { audienceSchema } from "../services/audienceService.js";
import { queryCategories, queryStatuses } from "../models/StudentQuery.js";
import { eventTypes } from "../models/PlacementEvent.js";

const revision = z.number().int().min(0);
const text = (label, min, max) => z.string({ error: `${label} is required` }).trim().min(min, min > 1 ? `${label} needs at least ${min} characters` : `${label} is required`).max(max, `Keep the ${label.toLowerCase()} within ${max.toLocaleString("en-IN")} characters`);
const optional = max => z.string().trim().max(max).default("");
const link = z.union([z.literal(""), z.string().trim().max(2000).pipe(z.url({ protocol: /^https?$/, error: "Enter a full link that starts with https://" }))]).default("");
const company = objectId.nullable().optional().transform(value => value || undefined);
const date = message => z.iso.datetime({ error: message }).transform(value => new Date(value));

const queryFields = { category: z.enum(queryCategories, { error: "Choose what this is about" }), subject: text("Subject", 5, 120), message: text("Message", 10, 3000), company };
export const raiseQuerySchema = z.object(queryFields).strict();
export const editQuerySchema = z.object({ ...queryFields, revision }).strict();
export const followUpSchema = z.object({ revision, message: text("Message", 2, 3000) }).strict();
export const respondSchema = z.object({ revision, action: z.enum(["REPLY", "RESOLVE", "REJECT", "REOPEN", "NOTE"]), message: text("Message", 2, 3000) }).strict();
export const assignSchema = z.object({ revision, assignee: objectId.nullable(), note: optional(1000) }).strict();
export const myQueriesSchema = z.object({ ...paging, status: z.enum(["", "ACTIVE", "CLOSED"]).default("") }).strict();
export const queryListSchema = z.object({ ...paging, search: optional(100), status: z.enum(["", ...queryStatuses]).default(""), category: z.enum(["", ...queryCategories]).default(""), assignee: z.union([z.enum(["", "ME", "NONE"]), objectId]).default(""), passingYear: batch }).strict();

export const pageSchema = z.object(paging).strict();
export const noticeListSchema = z.object({ ...paging, passingYear: batch }).strict();
const noticeFields = { title: text("Title", 3, 140), body: text("Message", 3, 5000), link, pinned: z.boolean().default(false), audience: audienceSchema, expiresAt: date("Choose a valid end date").nullable().optional().transform(value => value || undefined) };
export const noticeSchema = z.object(noticeFields).strict();
export const editNoticeSchema = z.object({ ...noticeFields, revision }).strict();

const eventFields = { title: text("Title", 3, 140), type: z.enum(eventTypes, { error: "Choose the kind of event" }), startsAt: date("Choose when it starts"), endsAt: date("Choose a valid end time").nullable().optional().transform(value => value || undefined),
  venue: optional(200), link, details: optional(3000), company, applicantsOnly: z.boolean().default(false), audience: audienceSchema };
const checkEvent = schema => schema.refine(value => !value.endsAt || value.endsAt > value.startsAt, "The end time must be after the start time")
  .refine(value => !value.applicantsOnly || value.company, "Choose a company to limit this to its applicants");
export const eventSchema = checkEvent(z.object(eventFields).strict());
export const editEventSchema = checkEvent(z.object({ ...eventFields, revision }).strict());
const DAY = 86400000;
export const calendarSchema = z.object({ from: z.iso.datetime().optional(), to: z.iso.datetime().optional(), passingYear: batch }).strict().transform(({ from, to, passingYear }) => {
  const start = from ? new Date(from) : new Date(); return { from: start, to: to ? new Date(to) : new Date(start.getTime() + 30 * DAY), passingYear };
}).refine(({ from, to }) => to > from && to - from <= 100 * DAY, "Choose a range of up to 100 days");
