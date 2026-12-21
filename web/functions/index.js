// Sends a push notification to everyone EXCEPT the person who just added an item.
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const { wasAdded, recipients, buildMessage } = require("./notify");

initializeApp();

// config.json is written by scripts/setup.mjs and matches your Firestore location.
function readRegion() {
  try {
    return require("./config.json").region;
  } catch (err) {
    if (err.code !== "MODULE_NOT_FOUND") throw err;
    return "us-central1";
  }
}

const DEAD_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

exports.notifyOnAdd = onDocumentWritten(
  { document: "items/{id}", region: readRegion() },
  async (event) => {
    const before = event.data.before.exists ? event.data.before.data() : null;
    const after = event.data.after.exists ? event.data.after.data() : null;
    if (!wasAdded(before, after)) return;

    const db = getFirestore();
    const snapshot = await db.collection("devices").get();
    const tokens = recipients(
      snapshot.docs.map((d) => ({ token: d.id, person: d.data().person })),
      after.lastBy || "Someone",
    );
    if (!tokens.length) return;

    const res = await getMessaging().sendEachForMulticast({
      tokens,
      data: buildMessage(after, event.params.id),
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
