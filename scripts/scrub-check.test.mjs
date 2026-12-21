import { test } from "node:test";
import assert from "node:assert/strict";
import { scanText, scanHistory, forbiddenPath, parsePrivate } from "./scrub-check.mjs";

// Fixtures are built by concatenation so this file does not trip the check itself.
const rules = (text, priv) => scanText("f.txt", text, priv).map((f) => f.rule);

test("flags a Google API key", () => {
  assert.deepEqual(rules("k = " + "AIza" + "x".repeat(35)), ["google-api-key"]);
});

test("flags a real hosting hostname but not placeholders or demo projects", () => {
  assert.deepEqual(rules("https://my-real-app" + ".web.app/x"), ["firebase-hostname"]);
  for (const host of ["YOUR-APP", "your-project", "PASTE_ME", "demo-restok"]) {
    assert.deepEqual(rules(`https://${host}.web.app/?add=Milk`), [], host);
  }
});

test("flags gmail addresses and web app ids", () => {
  assert.deepEqual(rules("someone@" + "gmail.com"), ["gmail-address"]);
  assert.deepEqual(rules('appId: "1:' + '123456789012:web:0a1b2c3d"'), ["firebase-app-id"]);
});

test("private terms match regardless of case and report the line", () => {
  const priv = parsePrivate("# comment\n\nzebra\n");
  assert.deepEqual(scanText("a.md", "ok\nZeBrA here", priv), [{ path: "a.md", line: 2, rule: "private-term" }]);
});

test("an allow: entry exempts only that exact substring", () => {
  const priv = parsePrivate("zebra\nallow:github.com/ZebraUser\n");
  assert.deepEqual(rules("see github.com/ZebraUser/repo", priv), []);
  assert.deepEqual(rules("see github.com/ZebraUser/repo by Zebra", priv), ["private-term"]);
});

test("forbids build output, keystores and per-deployment files", () => {
  for (const p of [
    "web/functions/node_modules/a/index.js", "android-widget/app/build/x.dex",
    "android-widget/local.properties", "release.keystore", "k.jks",
    "web/public/config.js", "web/.firebaserc", "web/functions/config.json", "web/firestore.rules",
  ]) assert.equal(forbiddenPath(p), true, p);
  for (const p of ["web/public/config.example.js", "web/firestore.rules.template", "web/.firebaserc.example", "android-widget/app/build.gradle.kts"]) {
    assert.equal(forbiddenPath(p), false, p);
  }
});

test("history: a contributor's gmail author line is fine, but private terms and secrets are not", () => {
  const author = "author Some One <someone@" + "gmail.com>";
  assert.deepEqual(scanHistory(author, parsePrivate("")), []);
  assert.deepEqual(scanHistory(author, parsePrivate("someone")).map((f) => f.rule), ["private-term"]);
  assert.deepEqual(scanHistory("+mail: someone@" + "gmail.com", parsePrivate("")).map((f) => f.rule), ["gmail-address"]);
});
