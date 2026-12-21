// Pure notification logic, kept apart from the Firebase wiring so it can be tested.

/** True for a new item, one re-added after being checked off, or a higher quantity. */
function wasAdded(before, after) {
  if (!after || after.checked) return false;
  return !before || before.checked === true || (after.qty || 0) > (before.qty || 0);
}

/** Tokens of every phone except the ones belonging to the person who added. */
function recipients(devices, by) {
  return devices.filter((d) => d.person !== by).map((d) => d.token);
}

function buildMessage(item, id) {
  const qty = item.qty > 1 ? ` (x${item.qty})` : "";
  return {
    title: `${item.lastBy || "Someone"} added ${item.name}${qty}`,
    body: "Shopping list updated",
    tag: `item-${id}`,
    url: "/",
  };
}

module.exports = { wasAdded, recipients, buildMessage };
