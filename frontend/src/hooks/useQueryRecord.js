import { useState } from "react";
import usePagedQuery from "./usePagedQuery.js";

// One conversation, refreshed in the background. A saved change shows at once and is
// replaced only by something newer, so a slow background read can't undo it on screen.
export default function useQueryRecord(base, id) {
  const read = usePagedQuery(id ? `${base}/${id}` : null, {}, 30000), [saved, setSaved] = useState(null);
  const query = [read.data, read.last, saved].filter(item => item?._id === id).sort((a, b) => b.revision - a.revision)[0] || null;
  return { query, error: query ? "" : read.error, refresh: read.refresh, setSaved };
}
