import Attendance from "../models/Attendance.js";
import ParticipationRule from "../models/ParticipationRule.js";
import StudentBlock from "../models/StudentBlock.js";

// Attendance marks, blocks and the rules for them. Additive: nothing existing is rewritten.
export async function setupStage9(connection, { apply = false } = {}) {
  const models = [Attendance, StudentBlock, ParticipationRule];
  if (apply) for (const model of models) {
    await connection.db.createCollection(model.collection.name).catch(error => { if (error.code !== 48) throw error; });
    await model.createIndexes();
  }
  return { database: connection.name, mode: apply ? "apply" : "dry-run", indexes: models.map(model => ({ collection: model.collection.name, definitions: model.schema.indexes() })) };
}
