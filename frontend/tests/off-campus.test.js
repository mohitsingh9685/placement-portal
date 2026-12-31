import test from "node:test";
import assert from "node:assert/strict";
import { fullLink, siteName } from "../src/utils/offCampus.js";

test("a pasted address becomes a full link, and other schemes are left alone", () => {
  assert.equal(fullLink(" northwind.com/careers "), "https://northwind.com/careers"); assert.equal(fullLink("northwind.com:8080/a"), "https://northwind.com:8080/a");
  for (const link of ["", "http://a.com", "https://a.com", "javascript:alert(1)", "mailto:hr@a.com"]) assert.equal(fullLink(link), link);
});
test("the card names the site the button opens", () => {
  assert.equal(siteName("https://www.linkedin.com/jobs/view/1"), "linkedin.com"); assert.equal(siteName("careers.example.co.in"), ""); assert.equal(siteName(undefined), "");
});
