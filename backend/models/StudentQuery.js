import mongoose from "mongoose";
export const queryCategories = ["DRIVE", "APPLICATION", "ATTENDANCE", "OFFER", "PROFILE", "TECHNICAL", "OTHER"];
// OPEN waits for the placement team, ANSWERED waits for the student.
export const queryStatuses = ["OPEN", "ANSWERED", "RESOLVED", "REJECTED"];
const id = mongoose.Schema.Types.ObjectId;
const entry = new mongoose.Schema({
  // NOTE and ASSIGNED entries are for staff and never leave the admin API.
  kind: { type: String, enum: ["REPLY", "RESOLVED", "REJECTED", "REOPENED", "NOTE", "ASSIGNED"], required: true },
  author: { type: id, required: true }, authorModel: { type: String, enum: ["Admin", "Student"], required: true }, authorName: String,
  body: { type: String, maxlength: 3000 }, at: { type: Date, default: Date.now },
});
const schema = new mongoose.Schema({
  student: { type: id, ref: "Student", required: true }, studentName: String, studentEmail: String,
  category: { type: String, enum: queryCategories, required: true },
  subject: { type: String, required: true, maxlength: 120 }, message: { type: String, required: true, maxlength: 3000 },
  company: { type: id, ref: "Company" },
  status: { type: String, enum: queryStatuses, default: "OPEN" },
  assignee: { type: id, ref: "Admin", default: null }, assigneeName: { type: String, default: "" },
  entries: [entry],
  waitingSince: { type: Date, default: Date.now }, answeredAt: Date, closedAt: Date, deletedAt: { type: Date, default: null },
  revision: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false });
schema.index({ student: 1, deletedAt: 1, updatedAt: -1 });
schema.index({ deletedAt: 1, status: 1, waitingSince: 1 });
schema.index({ deletedAt: 1, assignee: 1, status: 1 });
export default mongoose.model("StudentQuery", schema);
