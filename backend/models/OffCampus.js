import mongoose from "mongoose";
import { audienceFields } from "../services/audienceService.js";
// A company hiring outside the college. Students apply on its own site, so there are no applications, rounds or attendance.
const schema = new mongoose.Schema({
  company: { type: String, required: true, maxlength: 100 }, link: { type: String, required: true, maxlength: 2000 },
  role: { type: String, default: "", maxlength: 100 }, package: { type: String, default: "", maxlength: 40 }, details: { type: String, default: "", maxlength: 1000 },
  audience: audienceFields, lastDate: { type: Date, default: null }, // the end of that day in India
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true }, revision: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false });
export default mongoose.model("OffCampus", schema, "offcampuses");
