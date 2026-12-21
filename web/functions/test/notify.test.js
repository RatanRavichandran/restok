const { test } = require("node:test");
const assert = require("node:assert/strict");
const { wasAdded, buildMessage, recipients } = require("../notify");

test("new, re-added and increased items count as added", () => {
  assert.equal(wasAdded(null, { qty: 1, checked: false }), true);
  assert.equal(wasAdded({ qty: 1, checked: true }, { qty: 1, checked: false }), true);
  assert.equal(wasAdded({ qty: 1, checked: false }, { qty: 2, checked: false }), true);
});

test("check-off, delete and quantity decrease do not notify", () => {
  assert.equal(wasAdded({ qty: 1, checked: false }, { qty: 1, checked: true }), false);
  assert.equal(wasAdded({ qty: 1, checked: false }, null), false);
  assert.equal(wasAdded({ qty: 3, checked: false }, { qty: 2, checked: false }), false);
});

test("the person who added is not notified", () => {
  const devices = [{ token: "a", person: "Sam" }, { token: "b", person: "Alex" }];
  assert.deepEqual(recipients(devices, "Sam"), ["b"]);
});

test("message names who added what, with quantity above 1", () => {
  const msg = buildMessage({ name: "Milk", qty: 2, lastBy: "Sam" }, "milk");
  assert.equal(msg.title, "Sam added Milk (x2)");
  assert.equal(msg.tag, "item-milk");
  assert.equal(buildMessage({ name: "Eggs", qty: 1 }, "eggs").title, "Someone added Eggs");
});
