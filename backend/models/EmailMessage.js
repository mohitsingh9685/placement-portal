import mongoose from "mongoose";
import { EMAIL_TOPICS } from "../config/email.js";
// The waiting list for outgoing email. The fixed ID means an update can never be queued twice.
// The address is read from the student when sending, so it is not copied here.
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  topic: { type: String, enum: [...EMAIL_TOPICS, "daily"], required: true },
  priority: { type: Number, required: true },
  content: { type: mongoose.Schema.Types.Mixed, required: true },
  state: { type: String, enum: ["PENDING", "SENDING", "SENT", "FAILED", "SKIPPED"], default: "PENDING" },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, required: true },
  giveUpAt: { type: Date, required: true },
  lockedUntil: Date, sentAt: Date, providerId: String, error: String,
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });
schema.index({ state: 1, priority: 1, nextAttemptAt: 1 });
schema.index({ sentAt: 1 }, { sparse: true });
schema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 86400 });
export default mongoose.model("EmailMessage", schema);
