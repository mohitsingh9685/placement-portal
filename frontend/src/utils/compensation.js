export function formatCompensation(company) {
  if (company?.roles?.filter(role => role.isActive !== false).length > 1) return "Varies by role";
  if (company?.compensation?.mode === "TEXT") return company.compensation.description?.trim() || "Not specified";
  const amount = company?.compensation?.amount ?? company?.ctc;
  if (amount === undefined || amount === null || amount === "") return "Not specified";
  if (!Number.isFinite(Number(amount))) return String(amount);
  const formatted = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(Number(amount));
  const period = company?.compensation?.period;
  if (!period || period === "UNSPECIFIED") return `${formatted} (unit not specified)`;
  const suffix = period === "ANNUAL" ? "/ year" : period === "MONTHLY" ? "/ month" : "(period not specified)";
  return `₹${formatted} ${suffix}`;
}

const NUMBER = String.raw`\d[\d,]*(?:\.\d+)?`, UNIT = String.raw`(?:lpa|lakhs?|lacs?|crores?|cr|k|l)\b`, CURRENCY = String.raw`(?:₹|inr\b|rs\b\.?|[$€£])`;
const PERIOD = String.raw`(?:\/|per|a)\s*(?:month|annum|year|yr)\b|\/\s*(?:mo|pm|pa)\b|\bp\.?\s?[ma]\b\.?|\b(?:monthly|annually|yearly)\b`;
const PAY = new RegExp(String.raw`(${CURRENCY})?\s*(?<![\d.,])(${NUMBER})\s*(${UNIT})?(?:\s*(?:-|–|—|to)\s*${CURRENCY}?\s*(${NUMBER})\s*(${UNIT})?)?(?:\s*(${PERIOD}))?`, "gi");
const LABEL = /\b(?:ctc|stipend|salary|package|compensation|pay|offered|fixed|annual|monthly|up ?to|of|is|the|total)\b/gi;

function readPay(match, text) {
  const [found, currency = "", from, firstUnit = "", to, lastUnit = "", period = ""] = match, unit = (lastUnit || firstUnit).toLowerCase();
  const yearly = /annum|year|yr|pa$|a\.?$|annual/i.test(period), before = text.slice(0, match.index).split(/[|,;+\n]/).at(-1).slice(-30), named = /\b(?:ctc|stipend)\b[^\d]*$/i.test(before);
  // Without a rupee sign, "3 months" or "2026" must not be read as money.
  if (!currency && !(unit && (period || /^l|^cr/.test(unit))) && !(named && period)) return null;
  const lakhs = unit === "lpa" || (/^l/.test(unit) && yearly), symbol = /[$€£]/.test(currency) ? currency : "₹";
  const amount = `${symbol}${from}${to ? `–${to}` : ""}`, size = lakhs ? " LPA" : unit === "k" ? "k" : /^l/.test(unit) ? " lakh" : unit ? " crore" : "";
  // A figure called CTC or stipend is the main one; a bonus never is, unless it is all there is.
  const rank = /\b(?:bonus|incentives?|variable|esops?|bond)\b[^\d]*$/i.test(before) ? 0 : named ? 3 : lakhs || period ? 2 : 1;
  return { rank, found, label: `${/\bup ?to\s*$/i.test(before) ? "Up to " : ""}${amount}${size}${lakhs || !period ? "" : yearly ? "/year" : "/month"}` };
}

// The one figure worth a table cell, and whether anything was left out of it.
export function mainCompensation(company) {
  const text = formatCompensation(company), written = company?.compensation?.mode === "TEXT" && text === company.compensation.description?.trim();
  if (!written) return { label: text.replace(" / ", "/"), more: false, text };
  const main = [...text.matchAll(PAY)].map(match => readPay(match, text)).filter(Boolean).reduce((best, pay) => !best || pay.rank > best.rank ? pay : best, null);
  if (!main) return { label: text, more: false, text };
  return { label: main.label, more: /[\p{L}\d]/u.test(text.replace(main.found, " ").replace(LABEL, " ")), text };
}
