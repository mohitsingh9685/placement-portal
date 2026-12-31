import mongoose from "mongoose";
const schema = new mongoose.Schema({
  _id: { type: String, default: "college" },
  warnAt: { type: Number, default: 2 }, suggestAt: { type: Number, default: 3 }, drives: { type: Number, default: 5 },
  revision: { type: Number, default: 0 },
}, { timestamps: true, versionKey: false });
export default mongoose.model("ParticipationRule", schema);
