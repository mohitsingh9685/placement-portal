import mongoose from "mongoose";
// One record for each day's email, holding the period it covers. Repeating a run continues it.
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  mode: { type: String, enum: ["LIVE", "TEST"], required: true },
  from: { type: Date, required: true }, through: { type: Date, required: true },
  finishedAt: Date, queued: Number,
}, { versionKey: false });
schema.index({ mode: 1, through: -1 });
schema.index({ through: 1 }, { expireAfterSeconds: 90 * 86400 });
export default mongoose.model("EmailRun", schema);
