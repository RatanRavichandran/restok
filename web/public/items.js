// Pure list logic, shared by the app and its tests. No Firebase, no DOM.

export function cleanName(raw) {
  const name = String(raw).trim().replace(/\s+/g, " ");
  return Array.from(name).slice(0, 60).join("").trim();
}

/** Firestore document id for an item, so "Milk" and " milk " are the same item. */
export function slug(name) {
  const text = String(name).normalize("NFC").trim().toLowerCase();
  // Letters, combining marks (needed by Indic scripts and others) and digits of any language.
  const s = text.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  if (s) return s;
  let h = 0; // names with no letters or digits, such as emoji: stable hash
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return "item-" + h.toString(36);
}

/**
 * What adding `name` should write, given the stored item (or null).
 * Open item: quantity + 1. Checked-off item: needed again, quantity 1.
 */
export function planAdd(existing, name, who, now) {
  if (!existing) {
    const data = { name, qty: 1, checked: false, addedBy: who, lastBy: who, addedAt: now, updatedAt: now };
    return { type: "set", qty: 1, data };
  }
  if (existing.checked) {
    return { type: "update", qty: 1, data: { qty: 1, checked: false, lastBy: who, addedAt: now, updatedAt: now } };
  }
  const qty = (existing.qty || 1) + 1;
  return { type: "update", qty, data: { qty, lastBy: who, updatedAt: now } };
}

export function pushEnabled(vapidKey) {
  return Boolean(vapidKey) && !vapidKey.startsWith("PASTE");
}

/** Firebase reserves "demo-" project ids for local emulators. */
export function usesEmulators(projectId) {
  return String(projectId).startsWith("demo-");
}

/** Sort comparator on a Firestore timestamp field, oldest first. */
export function byTime(field) {
  const ms = (item) => (item[field] ? item[field].seconds * 1000 + item[field].nanoseconds / 1e6 : 0);
  return (a, b) => ms(a) - ms(b);
}
