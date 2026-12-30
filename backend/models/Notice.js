import mongoose from "mongoose";
import { audienceFields } from "../services/audienceService.js";
const schema = new mongoose.Schema({
  title: { type: String, required: true, maxlength: 140 }, body: { type: String, required: true, maxlength: 5000 },
  link: String, pinned: { type: Boolean, default: false }, audience: audienceFields, expiresAt: Date,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true }, authorName: String,
  revision: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false });
schema.index({ pinned: -1, createdAt: -1 });
export default mongoose.model("Notice", schema);
