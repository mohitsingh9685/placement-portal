import test from "node:test";
import assert from "node:assert/strict";
import { addDays, audienceLabel, calendarRange, dayKey, entryTitle, daySpan, itemsByDay, monthSpan, queryStatus, relativeDay, updateText, weekStart } from "../src/utils/support.js";

test("calendar days are days in India, whatever the UTC date is", () => {
  assert.equal(dayKey("2026-12-30T18:29:00Z"), "2026-12-30"); assert.equal(dayKey("2026-12-30T18:30:00Z"), "2026-12-31");
  assert.deepEqual(calendarRange("2026-12-31", 1), { from: "2026-12-30T18:30:00.000Z", to: "2026-12-31T18:30:00.000Z" });
  assert.deepEqual(Object.keys(itemsByDay([{ startsAt: "2026-12-30T18:00:00Z" }, { startsAt: "2026-12-30T19:00:00Z" }])), ["2026-12-30", "2026-12-31"]);
});
test("the calendar starts on the Monday of the chosen week and names its months", () => {
  assert.equal(weekStart("2026-12-30"), "2026-12-28"); assert.equal(weekStart("2026-12-28"), "2026-12-28"); assert.equal(weekStart("2027-01-03"), "2026-12-28");
  assert.equal(monthSpan(daySpan("2026-12-28", 35)), "December 2026 to January 2027"); assert.equal(monthSpan(daySpan("2027-02-01", 35)), "February to March 2027"); assert.equal(monthSpan(daySpan("2027-03-01", 7)), "March 2027");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01"); assert.equal(relativeDay("2027-01-01", "2026-12-31"), "Tomorrow");
});
test("query wording depends on who is reading", () => {
  assert.equal(queryStatus("OPEN"), "Waiting for a reply"); assert.equal(queryStatus("OPEN", true), "Needs a reply");
  assert.equal(entryTitle({ kind: "REPLY", from: "STUDENT", authorName: "Asha" }), "You"); assert.equal(entryTitle({ kind: "REPLY", from: "STUDENT", authorName: "Asha" }, true), "Asha");
  assert.equal(audienceLabel({}), "All students"); assert.equal(audienceLabel({ branches: ["CSE"], years: [2027] }), "CSE, Class of 2027");
});
test("an update leads with the event's own name but keeps real news as the title", () => {
  assert.deepEqual(updateText({ title: "New event", message: "Aptitude test\nFri, 1 Jan" }), { title: "Aptitude test", body: "Fri, 1 Jan", short: "Aptitude test" });
  assert.deepEqual(updateText({ title: "Event cancelled", message: "Aptitude test\nFri, 1 Jan" }), { title: "Event cancelled", body: "Aptitude test. Fri, 1 Jan", short: "Event cancelled" });
  assert.equal(updateText({ title: "Your query is solved", message: "When will it arrive?\nBy Friday." }).body, "When will it arrive? By Friday.");
  assert.equal(updateText({ title: "New placement drive", message: "DeltaX — Campus Drive 2027. View roles." }).short, "New drive: DeltaX");
});
