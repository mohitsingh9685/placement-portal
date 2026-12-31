import mongoose from "mongoose";
import { audienceFields } from "../services/audienceService.js";
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null },
  kind: { type: String, enum: ["DRIVE_PUBLISHED", "APPLICATION", "RESULT", "REQUEST", "DEADLINE", "QUERY", "NOTICE", "EVENT", "ATTENDANCE"], required: true },
  title: { type: String, required: true }, message: { type: String, required: true },
  company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
  application: { type: mongoose.Schema.Types.ObjectId, ref: "Application" },
  query: { type: mongoose.Schema.Types.ObjectId, ref: "StudentQuery" },
  notice: { type: mongoose.Schema.Types.ObjectId, ref: "Notice" },
  event: { type: mongoose.Schema.Types.ObjectId, ref: "PlacementEvent" },
  audience: { type: audienceFields, default: undefined },
  expiresAt: Date,
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });
schema.index({ recipient: 1, createdAt: -1 });
for (const source of ["query", "notice", "event"]) schema.index({ [source]: 1 }, { sparse: true });
export default mongoose.model("Notification", schema);
