// A batch is everyone graduating in the same year: "" is every batch, "none" is students without a year yet.
export const cleanBatch = value => value === "none" || /^(19|2[01])\d{2}$/.test(String(value ?? "")) ? String(value) : "";
// Named after the four-year course; shorter courses finishing that year are in the same batch.
export const batchLabel = (batch, all = "All batches") => !batch ? all : batch === "none" ? "No batch yet" : `${batch - 4}–${batch}`;
// The year to fill in on new drives, notices and imports; nothing unless one real batch is chosen.
export const yearOf = batch => /^\d{4}$/.test(batch) ? batch : "";
export function batchOptions(data, chosen) {
  const known = (data?.batches || []).map(item => [String(item.year), item.students]);
  if (yearOf(chosen) && !known.some(([year]) => year === chosen)) known.push([chosen, 0]);
  known.sort((a, b) => b[0] - a[0]);
  return [["", null], ...known, ...(data?.unset || chosen === "none" ? [["none", data?.unset || 0]] : [])];
}
