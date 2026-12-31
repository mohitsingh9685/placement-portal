import assert from "node:assert/strict";
import { test } from "node:test";
import { offerPackage, squarePhoto, stripCount, stripPeople, toneFor } from "../src/utils/placed.js";

test("photos are asked for as a square around the face", () => {
  assert.equal(squarePhoto("https://res.cloudinary.com/demo/image/upload/v1/a.jpg", 96), "https://res.cloudinary.com/demo/image/upload/c_fill,g_face,w_96,h_96,q_auto,f_auto/v1/a.jpg");
  assert.equal(squarePhoto("https://lh3.googleusercontent.com/a/x=s96-c", 400), "https://lh3.googleusercontent.com/a/x=s400-c");
  assert.equal(squarePhoto("https://example.invalid/a.png", 96), "https://example.invalid/a.png");
  assert.equal(squarePhoto(undefined, 96), "");
});
test("an offer fills in the package only when it is one clear figure", () => {
  assert.equal(offerPackage({ mode: "TEXT", description: "CTC 6 LPA plus joining bonus" }), "₹6 LPA");
  assert.equal(offerPackage({ mode: "AMOUNT", amount: 1200000, period: "ANNUAL" }), "₹12,00,000/year");
  assert.equal(offerPackage({ mode: "AMOUNT", amount: 12 }), "");
  assert.equal(offerPackage(null), "");
});
test("the strip shows three to five people and reaches everyone", () => {
  assert.deepEqual([350, 700, 1000, 1400].map(stripCount), [3, 3, 4, 5]);
  for (const total of [1, 3, 6, 7, 20]) for (const count of [3, 4, 5]) {
    const people = Array.from({ length: total }, (_, index) => index), seen = new Set();
    for (let turn = 0, at = 0; turn < total; turn++, at = (at + count) % total) {
      const shown = stripPeople(people, at, count);
      assert.equal(new Set(shown).size, Math.min(count, total)); shown.forEach(person => seen.add(person));
    }
    assert.equal(seen.size, total);
  }
});
test("a person keeps one colour", () => assert.equal(toneFor("Asha"), toneFor("Asha")));
