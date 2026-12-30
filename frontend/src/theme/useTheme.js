import { useSyncExternalStore } from "react";

const root = () => document.documentElement;
function subscribe(notify) {
  const observer = new MutationObserver(notify);
  observer.observe(root(), { attributes: true, attributeFilter: ["class"] });
  // Keep other open tabs in step.
  const synced = event => { if (event.key === "theme") root().classList.toggle("dark", event.newValue === "dark"); };
  window.addEventListener("storage", synced);
  return () => { observer.disconnect(); window.removeEventListener("storage", synced); };
}
export default function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => root().classList.contains("dark") ? "dark" : "light");
  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    root().classList.toggle("dark", next === "dark");
    try { localStorage.setItem("theme", next); } catch { /* storage blocked: the choice lasts for this visit */ }
  }
  return { theme, toggle };
}
