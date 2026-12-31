import mongoose from "mongoose";
import AuditLog from "../models/AuditLog.js";
import OffCampus from "../models/OffCampus.js";
import ApiError from "../utils/ApiError.js";
import { escapeRegex, pageMeta } from "../validators/listValidator.js";
import { audienceFilter } from "./audienceService.js";
import { audienceForBatch } from "./batchService.js";

const inTransaction = async work => { let result; await mongoose.connection.transaction(async session => { result = await work(session); }); return result; };
const audit = (admin, action, entry, session) => AuditLog.create([{ actor: admin._id, actorModel: "Admin", action, target: String(entry._id), details: { companyName: entry.company } }], { session });

// Students see open companies meant for them; the placement team sees every one, open or ended.
export async function listOffCampus({ page, limit, search, show, passingYear }, user, staff) {
  const term = search && { $regex: escapeRegex(search), $options: "i" }, now = new Date(), ended = staff && show === "ENDED";
  const filter = { $and: [ended ? { lastDate: { $lt: now, $ne: null } } : { $or: [{ lastDate: null }, { lastDate: { $gte: now } }] },
    staff ? audienceForBatch(passingYear) : audienceFilter(user), ...(term ? [{ $or: [{ company: term }, { role: term }] }] : [])] };
  const [entries, total] = await Promise.all([
    OffCampus.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).select(staff ? "-createdBy" : "company link role package details lastDate createdAt").lean(),
    OffCampus.countDocuments(filter),
  ]);
  return { entries, ...pageMeta(total, { page, limit }) };
}
export const addOffCampus = (admin, input) => inTransaction(async session => {
  const [entry] = await OffCampus.create([{ ...input, createdBy: admin._id }], { session });
  await audit(admin, "OFF_CAMPUS_ADDED", entry, session);
  return { _id: entry._id };
});
export const updateOffCampus = (admin, id, { revision, ...input }) => inTransaction(async session => {
  const entry = await OffCampus.findOneAndUpdate({ _id: id, revision }, { $set: input, $inc: { revision: 1 } }, { returnDocument: "after", session });
  if (!entry) throw await OffCampus.exists({ _id: id }).session(session) ? new ApiError(409, "This company was changed by someone else. Refresh before saving.") : new ApiError(404, "Company not found");
  await audit(admin, "OFF_CAMPUS_UPDATED", entry, session);
  return { _id: id };
});
export const removeOffCampus = (admin, id) => inTransaction(async session => {
  const entry = await OffCampus.findByIdAndDelete(id, { session });
  if (!entry) throw new ApiError(404, "Company not found");
  await audit(admin, "OFF_CAMPUS_REMOVED", entry, session);
  return { success: true };
});
