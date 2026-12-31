import { mainCompensation } from "./compensation.js";

const TONES = ["green", "amber", "violet", "coral", "pink"];
// Each person keeps the same colour wherever they appear.
export const toneFor = name => TONES[[...String(name || "")].reduce((sum, letter) => sum + letter.codePointAt(0), 0) % TONES.length];

// Asks the photo host for a square cut around the face, at the size it is shown.
export function squarePhoto(url, size) {
  if (/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url || "")) return url.replace("/image/upload/", `/image/upload/c_fill,g_face,w_${size},h_${size},q_auto,f_auto/`);
  if (/^https:\/\/lh\d\.googleusercontent\.com\//.test(url || "")) return url.replace(/=s\d+(-c)?$/, `=s${size}-c`);
  return url || "";
}
// The pay from an offer, when it is short enough to show as one figure.
export function offerPackage(compensation) {
  const { label } = mainCompensation({ compensation });
  return label === "Not specified" || label.includes("unit not specified") || label.length > 40 ? "" : label;
}
// Phones stack three people; wider screens fit three to five side by side.
export const stripCount = width => width < 600 ? 3 : Math.max(3, Math.min(5, Math.floor(width / 250)));
export const stripPeople = (people, at, count) => Array.from({ length: Math.min(count, people.length) }, (_, index) => people[(at + index) % people.length]);
