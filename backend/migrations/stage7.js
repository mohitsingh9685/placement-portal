import StudentQuery from "../models/StudentQuery.js";
import Notice from "../models/Notice.js";
import PlacementEvent from "../models/PlacementEvent.js";
import Notification from "../models/Notification.js";

// Query, notice and calendar collections. Additive: nothing existing is rewritten.
export async function setupStage7(connection, { apply = false } = {}) {
  const models = [StudentQuery, Notice, PlacementEvent, Notification];
  if (apply) for (const model of models) {
    await connection.db.createCollection(model.collection.name).catch(error => { if (error.code !== 48) throw error; });
    await model.createIndexes();
  }
  return { database: connection.name, mode: apply ? "apply" : "dry-run", indexes: models.map(model => ({ collection: model.collection.name, definitions: model.schema.indexes() })) };
}
