import EmailMessage from "../models/EmailMessage.js";
import EmailRun from "../models/EmailRun.js";

// The email waiting list and its daily run records. Additive: nothing existing is rewritten.
export async function setupStage8(connection, { apply = false } = {}) {
  const models = [EmailMessage, EmailRun];
  if (apply) for (const model of models) {
    await connection.db.createCollection(model.collection.name).catch(error => { if (error.code !== 48) throw error; });
    await model.createIndexes();
  }
  return { database: connection.name, mode: apply ? "apply" : "dry-run", indexes: models.map(model => ({ collection: model.collection.name, definitions: model.schema.indexes() })) };
}
