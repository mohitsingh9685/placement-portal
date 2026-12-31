import Student from "../models/Student.js";
import ApprovedStudent from "../models/ApprovedStudent.js";
import JobRole from "../models/JobRole.js";
import PlacedStudent from "../models/PlacedStudent.js";

// A batch is everyone graduating in the same year. "" is every batch, "none" is students without a year yet.
const chosen = batch => batch !== "" && batch != null;
export const batchYear = batch => batch === "none" ? null : batch; // null also matches a missing year
export const yearFilter = batch => chosen(batch) ? { passingYear: batchYear(batch) } : {};
export const studentsInBatch = async batch => chosen(batch) ? { student: { $in: await Student.distinct("_id", { role: "student", ...yearFilter(batch) }) } } : {};
// Roles that take this batch: they name its year, or no year at all.
export const rolesForBatch = batch => ({ $or: [{ "eligibility.passingYears": { $exists: false } }, { "eligibility.passingYears": { $size: 0 } }, ...(batch === "none" ? [] : [{ "eligibility.passingYears": batch }])] });
// What was sent to everyone belongs to every batch.
export const audienceForBatch = batch => chosen(batch) ? { $or: [{ "audience.years.0": { $exists: false } }, ...(batch === "none" ? [] : [{ "audience.years": batch }])] } : {};
// Someone's own profile wins over the year on the college list.
export const rosterYear = { $ifNull: ["$student.passingYear", "$passingYear"] };

export async function listBatches(now = new Date()) {
  const [listed, ...known] = await Promise.all([
    ApprovedStudent.aggregate([{ $match: { role: "student" } }, { $lookup: { from: Student.collection.name, localField: "email", foreignField: "email", pipeline: [{ $match: { role: "student" } }, { $project: { passingYear: 1 } }], as: "student" } },
      { $set: { student: { $arrayElemAt: ["$student", 0] } } }, { $group: { _id: rosterYear, students: { $sum: 1 } } }]),
    Student.distinct("passingYear", { role: "student" }), JobRole.distinct("eligibility.passingYears"), PlacedStudent.distinct("passingYear"),
  ]);
  // The batch graduating in this academic year (July to June) and the next one are always there, even before anyone is added.
  const [year, month] = now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).split("-").map(Number), current = month >= 7 ? year + 1 : year;
  const count = value => listed.find(row => (row._id ?? null) === value)?.students || 0;
  const years = [...new Set([current, current + 1, ...listed.map(row => row._id), ...known.flat()])].filter(Number.isInteger).sort((a, b) => b - a);
  return { batches: years.map(value => ({ year: value, students: count(value) })), unset: count(null), current };
}
