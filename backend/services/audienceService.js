import mongoose from "mongoose";
import { z } from "zod";
import { academicPrograms } from "../config/academicPrograms.js";

// Who a notice, event or notification is for. An empty list means "everyone" for that field.
const fields = { courses: "course", branches: "branch", years: "passingYear" };
export const audienceFields = new mongoose.Schema({ courses: { type: [String], default: undefined }, branches: { type: [String], default: undefined }, years: { type: [Number], default: undefined } }, { _id: false });
const known = (values, message) => z.array(z.string().trim().refine(value => values.includes(value), message)).max(values.length).default([]).transform(list => [...new Set(list)]);
export const audienceSchema = z.object({
  courses: known(academicPrograms.map(program => program.course), "Choose a course from the list"),
  branches: known([...new Set(academicPrograms.flatMap(program => program.branches))], "Choose a branch from the list"),
  years: z.array(z.number().int().min(1950).max(2200)).max(10).default([]).transform(list => [...new Set(list)]),
}).strict().default({ courses: [], branches: [], years: [] });

export const audienceFilter = student => ({ $and: Object.entries(fields).map(([list, field]) => ({
  $or: [{ [`audience.${list}.0`]: { $exists: false } }, ...(student[field] == null || student[field] === "" ? [] : [{ [`audience.${list}`]: student[field] }])],
})) });
// The same rule for a record already loaded into memory.
export const inAudience = (student, audience) => Object.entries(fields).every(([list, field]) => !audience?.[list]?.length || audience[list].includes(student[field]));
