import { useSyncExternalStore } from "react";
import useAuth from "../auth/useAuth.js";
import { cleanBatch } from "../utils/batch.js";
import { isStaffRole } from "../utils/permissions.js";

// The chosen batch, shared by every admin page and remembered on this device.
const listeners = new Set();
let current;
const read = () => current ??= (() => { try { return cleanBatch(localStorage.getItem("batch")); } catch { return ""; } })();
function subscribe(notify) {
  const synced = event => { if (event.key === "batch") { current = cleanBatch(event.newValue); notify(); } };
  listeners.add(notify); window.addEventListener("storage", synced);
  return () => { listeners.delete(notify); window.removeEventListener("storage", synced); };
}
function setBatch(value) {
  current = cleanBatch(value);
  try { if (current) localStorage.setItem("batch", current); else localStorage.removeItem("batch"); } catch { /* storage blocked: the choice lasts for this visit */ }
  for (const notify of listeners) notify();
}
export default function useBatch() {
  const { user } = useAuth(), batch = useSyncExternalStore(subscribe, read);
  return { batch: isStaffRole(user?.role) ? batch : "", setBatch };
}
