// People paste addresses without the https:// part. Anything with another scheme is left for the server to refuse.
export function fullLink(text) {
  const link = text.trim();
  return !link || /^[a-z\d.+-]+:(?!\d)/i.test(link) ? link : `https://${link}`;
}
// Tells students where the button leads.
export function siteName(link) {
  try { return new URL(link).hostname.replace(/^www\./, ""); } catch { return ""; }
}
