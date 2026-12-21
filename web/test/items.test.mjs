import { test } from "node:test";
import assert from "node:assert/strict";
import { slug, cleanName, planAdd, pushEnabled, usesEmulators, byTime } from "../public/items.js";

test("slug ignores case, spacing and punctuation", () => {
  assert.equal(slug("  Brown   Bread! "), "brown-bread");
  assert.equal(slug("MILK"), slug("milk"));
});

test("slug keeps accented and non-Latin letters", () => {
  assert.equal(slug("Jalapeño"), "jalapeño");
  assert.equal(slug("हल्दी 500g"), "हल्दी-500g");
  assert.notEqual(slug("हल्दी 500g"), slug("चावल 500g"));
});

test("slug treats composed and decomposed accents as the same item", () => {
  assert.equal(slug("Cafe\u0301"), slug("Café"));
});

test("slug falls back to a stable id for names with no letters or digits", () => {
  assert.match(slug("🥛"), /^item-[0-9a-z]+$/);
  assert.equal(slug("🥛"), slug(" 🥛 "));
  assert.notEqual(slug("🥛"), slug("🍞"));
});

test("cleanName collapses spaces and limits to 60 characters without splitting emoji", () => {
  assert.equal(cleanName("  brown \n bread "), "brown bread");
  assert.equal(cleanName("a".repeat(59) + "🥛🥛"), "a".repeat(59) + "🥛");
});

test("adding a new item creates it with quantity 1", () => {
  assert.deepEqual(planAdd(null, "Milk", "Sam", 5), {
    type: "set",
    qty: 1,
    data: { name: "Milk", qty: 1, checked: false, addedBy: "Sam", lastBy: "Sam", addedAt: 5, updatedAt: 5 },
  });
});

test("adding an open item bumps its quantity and keeps who first added it", () => {
  assert.deepEqual(planAdd({ qty: 2, checked: false }, "Milk", "Sam", 5), {
    type: "update", qty: 3, data: { qty: 3, lastBy: "Sam", updatedAt: 5 },
  });
  assert.equal(planAdd({ checked: false }, "Milk", "Sam", 5).qty, 2);
});

test("adding a checked-off item restores it at quantity 1", () => {
  assert.deepEqual(planAdd({ qty: 4, checked: true }, "Milk", "Sam", 5), {
    type: "update", qty: 1, data: { qty: 1, checked: false, lastBy: "Sam", addedAt: 5, updatedAt: 5 },
  });
});

test("push needs a real VAPID key", () => {
  assert.equal(pushEnabled(""), false);
  assert.equal(pushEnabled(undefined), false);
  assert.equal(pushEnabled("PASTE_ME"), false);
  assert.equal(pushEnabled("B" + "a".repeat(80)), true);
});

test("only demo- projects use the local emulators", () => {
  assert.equal(usesEmulators("demo-restok"), true);
  assert.equal(usesEmulators("my-demo-project"), false);
});

test("byTime orders items added within the same second", () => {
  const later = { n: "bread", addedAt: { seconds: 10, nanoseconds: 800e6 } };
  const earlier = { n: "eggs", addedAt: { seconds: 10, nanoseconds: 100e6 } };
  assert.deepEqual([later, earlier].sort(byTime("addedAt")).map((i) => i.n), ["eggs", "bread"]);
});
