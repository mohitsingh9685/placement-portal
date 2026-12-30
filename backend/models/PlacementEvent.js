import mongoose from "mongoose";
import { audienceFields } from "../services/audienceService.js";
export const eventTypes = ["TALK", "TEST", "INTERVIEW", "OTHER"];
const schema = new mongoose.Schema({
  title: { type: String, required: true, maxlength: 140 }, type: { type: String, enum: eventTypes, required: true },
  startsAt: { type: Date, required: true }, endsAt: Date,
  venue: { type: String, maxlength: 200 }, link: String, details: { type: String, maxlength: 3000 },
  company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
  // Only students whose application to the company is still active.
  applicantsOnly: { type: Boolean, default: false }, audience: audienceFields,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true }, authorName: String,
  revision: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false });
schema.index({ startsAt: 1 });
schema.index({ company: 1 });
export default mongoose.model("PlacementEvent", schema);
