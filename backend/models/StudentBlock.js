import mongoose from "mongoose";
export const blockKinds = ["DRIVES", "UNTIL", "MANUAL"];
const id = mongoose.Schema.Types.ObjectId;
// A blocked student can still sign in, but cannot apply. Old blocks are kept as history.
const schema = new mongoose.Schema({
  student: { type: id, ref: "Student", required: true },
  reason: { type: String, required: true, maxlength: 500 },
  kind: { type: String, enum: blockKinds, required: true }, drives: Number, until: Date,
  misses: { type: Number, default: 0 },
  by: { type: id, ref: "Admin", required: true }, byName: String,
  liftedAt: { type: Date, default: null }, liftedBy: { type: id, ref: "Admin" }, liftedByName: String, liftReason: String,
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });
schema.index({ student: 1, createdAt: -1 });
export default mongoose.model("StudentBlock", schema);
