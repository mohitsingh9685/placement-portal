import mongoose from "mongoose";
import cloudinary from "../config/cloudinary.js";
import Application from "../models/Application.js";
import AuditLog from "../models/AuditLog.js";
import Company from "../models/Company.js";
import PlacedStudent from "../models/PlacedStudent.js";
import Student from "../models/Student.js";
import ApiError from "../utils/ApiError.js";
import uploadToCloudinary from "../utils/uploadToCloudinary.js";
import { studentsInBatch, yearFilter } from "./batchService.js";
import { escapeRegex, pageMeta } from "../validators/listValidator.js";

// Replaced in tests and the preview, which never contact the real photo storage.
export const photoStorage = {
  upload: async file => { const saved = await uploadToCloudinary(file.buffer, "placement-portal/placed-students"); return { url: saved.secure_url, publicId: saved.public_id }; },
  remove: publicId => cloudinary.uploader.destroy(publicId),
};
export const discardPhoto = async photo => { if (photo?.publicId) await photoStorage.remove(photo.publicId).catch(() => {}); };
const placed = { $or: [{ "offer.status": { $in: ["ACCEPTED", "JOINED"] } }, { status: "PLACED" }] };
const inTransaction = async work => { let result; await mongoose.connection.transaction(async session => { result = await work(session); }); return result; };
const audit = (admin, action, entry, session) => AuditLog.create([{ actor: admin._id, actorModel: "Admin", action, target: String(entry._id), details: { title: entry.name } }], { session });

export async function listPlaced({ page, limit, search, passingYear }, staff) {
  const term = search && { $regex: escapeRegex(search), $options: "i" }, conditions = term ? [{ $or: [{ name: term }, { company: term }, { branch: term }] }] : [];
  // Students always see everyone; the batch switch is for the placement team. Without its own batch, an entry follows the student's.
  if (staff && passingYear !== "") {
    const linked = { passingYear: null, ...await studentsInBatch(passingYear) };
    conditions.push({ $or: [linked, passingYear === "none" ? { passingYear: null, student: null } : yearFilter(passingYear)] });
  }
  const filter = conditions.length ? { $and: conditions } : {};
  const [entries, total] = await Promise.all([
    PlacedStudent.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate("student", "profilePicture passingYear").lean(),
    PlacedStudent.countDocuments(filter),
  ]);
  return { entries: entries.map(entry => ({ _id: entry._id, name: entry.name, branch: entry.branch, company: entry.company, package: entry.package,
    photo: entry.photo?.url || entry.student?.profilePicture?.url || "", ...(staff ? { ownPhoto: Boolean(entry.photo?.url), revision: entry.revision, passingYear: entry.passingYear ?? entry.student?.passingYear ?? null } : {}) })), ...pageMeta(total, { page, limit }) };
}

// Students with an accepted offer who are not on the page yet.
export async function suggestPlaced({ page, limit, search, passingYear }) {
  const shown = await PlacedStudent.distinct("_id", { student: { $ne: null } });
  const filter = { $and: [placed, await studentsInBatch(passingYear), { _id: { $nin: shown } }, ...(search ? [{ "snapshot.name": { $regex: escapeRegex(search), $options: "i" } }] : [])] };
  const [apps, total] = await Promise.all([
    Application.find(filter).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).select("student company snapshot.name snapshot.branch snapshot.roleTitle snapshot.compensation offer.compensationDetails").lean(),
    Application.countDocuments(filter),
  ]);
  const [students, companies] = await Promise.all([Student.find({ _id: { $in: apps.map(app => app.student) } }).select("profilePicture passingYear").lean(), Company.find({ _id: { $in: apps.map(app => app.company) } }).select("companyName").lean()]);
  const find = (list, id) => list.find(item => String(item._id) === String(id));
  return { entries: apps.map(app => ({ application: app._id, name: app.snapshot.name, branch: app.snapshot.branch || "", passingYear: find(students, app.student)?.passingYear ?? null, role: app.snapshot.roleTitle || "", company: find(companies, app.company)?.companyName || "",
    photo: find(students, app.student)?.profilePicture?.url || "", compensation: app.offer?.compensationDetails ? { mode: "TEXT", description: app.offer.compensationDetails } : app.snapshot.compensation || null })), ...pageMeta(total, { page, limit }) };
}

async function withPhoto(file, save) {
  const photo = file ? await photoStorage.upload(file) : null;
  try { return await save(photo); } catch (error) { await discardPhoto(photo); throw error; }
}
export const addPlaced = (admin, { application: id, ...input }, file) => withPhoto(file, photo => inTransaction(async session => {
  const application = id && await Application.findOne({ _id: id, ...placed }).select("student").session(session).lean();
  if (id && !application) throw new ApiError(409, "This student no longer has an accepted offer.");
  if (id && await PlacedStudent.exists({ _id: id }).session(session)) throw new ApiError(409, "This student is already on the page.");
  const [entry] = await PlacedStudent.create([{ ...input, ...(application ? { _id: application._id, student: application.student } : {}), ...(photo ? { photo } : {}), addedBy: admin._id }], { session });
  await audit(admin, "PLACED_STUDENT_ADDED", entry, session);
  return { _id: entry._id };
}));
export const updatePlaced = (admin, id, { revision, removePhoto, ...input }, file) => withPhoto(file, async photo => {
  const before = await inTransaction(async session => {
    const old = await PlacedStudent.findOneAndUpdate({ _id: id, revision }, { $set: { ...input, ...(photo ? { photo } : removePhoto ? { photo: { url: "", publicId: "" } } : {}) }, $inc: { revision: 1 } }, { returnDocument: "before", session });
    if (!old) throw await PlacedStudent.exists({ _id: id }).session(session) ? new ApiError(409, "This student was changed by someone else. Refresh before saving.") : new ApiError(404, "Student not found");
    await audit(admin, "PLACED_STUDENT_UPDATED", { _id: id, name: input.name }, session);
    return old;
  });
  if (photo || removePhoto) await discardPhoto(before.photo);
  return { _id: id };
});
export async function removePlaced(admin, id) {
  const entry = await inTransaction(async session => {
    const found = await PlacedStudent.findByIdAndDelete(id, { session });
    if (!found) throw new ApiError(404, "Student not found");
    await audit(admin, "PLACED_STUDENT_REMOVED", found, session);
    return found;
  });
  await discardPhoto(entry.photo);
  return { success: true };
}
