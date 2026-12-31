import mongoose from "mongoose";
export const attendanceMarks = ["PRESENT", "ABSENT", "EXCUSED"];
const id = mongoose.Schema.Types.ObjectId;
const mark = new mongoose.Schema({
  round: { type: String, required: true }, name: { type: String, required: true },
  mark: { type: String, enum: attendanceMarks, required: true },
  by: { type: id, ref: "Admin", required: true }, byName: String, at: { type: Date, required: true },
  // The absence alert sent to the student, so a correction can take it back.
  notice: String,
}, { _id: false });
// One record per application: `_id` is the application's own id.
const schema = new mongoose.Schema({
  _id: { type: id, required: true },
  student: { type: id, ref: "Student", required: true }, company: { type: id, ref: "Company", required: true },
  drive: { type: id, ref: "Drive", required: true }, role: { type: id, ref: "JobRole" },
  marks: [mark],
  // Worked out from the marks. Missing any part of one company is a single miss.
  missed: { type: Boolean, default: false }, missedAt: { type: Date, default: null }, attended: { type: Boolean, default: false },
}, { timestamps: true, versionKey: false });
schema.index({ student: 1, missed: 1 });
schema.index({ drive: 1 });
export default mongoose.model("Attendance", schema);
