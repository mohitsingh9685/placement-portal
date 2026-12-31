import mongoose from "mongoose";
// Someone shown on the placed students page. When added from an offer, _id is that application's id,
// so the same offer can never be shown twice, and `student` lets the page use their current profile photo.
const schema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 100 }, branch: { type: String, required: true, maxlength: 60 },
  company: { type: String, required: true, maxlength: 100 }, package: { type: String, required: true, maxlength: 40 }, passingYear: Number,
  photo: { url: { type: String, default: "" }, publicId: { type: String, default: "" } },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student" },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true },
  revision: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false });
export default mongoose.model("PlacedStudent", schema);
