// Sends a push notification to everyone EXCEPT the person who just added an item.
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");

initializeApp();

// Must match the Firestore location you pick in the console (asia-south1 = Mumbai).
const REGION = "asia-south1";

const DEAD_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

exports.notifyOnAdd = onDocumentWritten(
  { document: "items/{id}", region: REGION },
  async (event) => {
    const before = event.data.before.exists ? event.data.before.data() : null;
    const after = event.data.after.exists ? event.data.after.data() : null;
    if (!after || after.checked) return;

    // "Added" = brand new, re-added after being checked off, or quantity went up.
    const justAdded =
      !before ||
      before.checked === true ||
      (after.qty || 0) > (before.qty || 0);
    if (!justAdded) return;

    const by = after.lastBy || "Someone";
    const db = getFirestore();
    const devices = await db.collection("devices").get();

    const tokens = [];
    devices.forEach((d) => {
      if (d.data().person !== by) tokens.push(d.id);
    });
    if (!tokens.length) return;

    const qtyText = after.qty > 1 ? ` (x${after.qty})` : "";
    const res = await getMessaging().sendEachForMulticast({
      tokens,
      data: {
        title: `${by} added ${after.name}${qtyText}`,
        body: "Shopping list updated",
        tag: `item-${event.params.id}`,
        url: "/",
      },
      webpush: { headers: { Urgency: "high", TTL: "3600" } },
    });

    // Clean up tokens for phones that uninstalled / revoked notifications.
    const batch = db.batch();
    let dead = 0;
    res.responses.forEach((r, i) => {
      if (!r.success && DEAD_TOKEN_CODES.has(r.error?.code)) {
        batch.delete(db.collection("devices").doc(tokens[i]));
        dead++;
      }
    });
    if (dead) await batch.commit();
  }
);
