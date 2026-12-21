import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { parseFirebaseConfig, functionRegion, validateAnswers, renderRules } from "./setup.mjs";

const PASTED = `
// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "key-123",
  authDomain: "demo-proj.firebaseapp.com",
  projectId: "demo-proj",
  storageBucket: "demo-proj.firebasestorage.app",
  messagingSenderId: "42",
  appId: "1:42:web:abc"
};`;

const CONFIG = parseFirebaseConfig(PASTED);
const answers = (over = {}) => ({
  firebaseConfig: CONFIG, vapidKey: "", householdEmail: "household@example.com",
  people: ["Sam", "Alex"], location: "asia-south1", ...over,
});

test("reads the block copied from the Firebase console", () => {
  assert.equal(CONFIG.projectId, "demo-proj");
  assert.equal(CONFIG.appId, "1:42:web:abc");
  assert.equal(Object.keys(CONFIG).length, 6);
});

test("also reads JSON style and single quotes", () => {
  assert.equal(parseFirebaseConfig(`{"apiKey": "k"}`).apiKey, "k");
  assert.equal(parseFirebaseConfig(`{ projectId: 'p-1' }`).projectId, "p-1");
});

test("maps multi-region database locations to a function region", () => {
  assert.equal(functionRegion("nam5"), "us-central1");
  assert.equal(functionRegion("eur3"), "europe-west1");
  assert.equal(functionRegion("asia-south1"), "asia-south1");
});

test("accepts good answers", () => {
  assert.deepEqual(validateAnswers(answers()), []);
});

test("rejects missing config, bad email, no people and bad location", () => {
  const errors = validateAnswers(answers({
    firebaseConfig: { apiKey: "PASTE_ME" }, householdEmail: "nope", people: [], location: "Mumbai!",
  }));
  for (const word of ["apiKey", "projectId", "email", "name", "location"]) {
    assert.ok(errors.some((e) => e.includes(word)), `no error mentioning ${word}: ${errors}`);
  }
});

test("rejects an email that could break out of the rules string", () => {
  assert.notDeepEqual(validateAnswers(answers({ householdEmail: "a'||true||'@b.co" })), []);
});

test("writes the household email into the security rules", () => {
  assert.equal(renderRules("x == '__HOUSEHOLD_EMAIL__';", "h@example.com"), "x == 'h@example.com';");
});

test("running the script writes all four files", async () => {
  const root = mkdtempSync(join(tmpdir(), "restok-setup-"));
  const web = join(root, "web");
  for (const d of ["web/public", "web/functions", "scripts"]) mkdirSync(join(root, d), { recursive: true });
  const here = dirname(fileURLToPath(import.meta.url));
  writeFileSync(join(root, "scripts", "setup.mjs"), readFileSync(join(here, "setup.mjs")));
  writeFileSync(join(web, "firestore.rules.template"), "email == '__HOUSEHOLD_EMAIL__'");

  // Pasted block, blank line to end it, then: VAPID (empty), email (default), people, location.
  const input = `${PASTED}\n\n\n\nSam, Alex\nnam5\n`;
  const run = spawnSync(process.execPath, [join(root, "scripts", "setup.mjs")], { input, encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);

  const read = (p) => readFileSync(join(web, p), "utf8");
  assert.equal(JSON.parse(read(".firebaserc")).projects.default, "demo-proj");
  assert.equal(JSON.parse(read("functions/config.json")).region, "us-central1");
  assert.equal(read("firestore.rules"), "email == 'household@example.com'");
  writeFileSync(join(web, "public", "config.mjs"), read("public/config.js"));
  const config = await import(pathToFileURL(join(web, "public", "config.mjs")).href);
  assert.deepEqual(config.PEOPLE, ["Sam", "Alex"]);
  assert.equal(config.firebaseConfig.apiKey, "key-123");
  assert.equal(config.VAPID_KEY, "");
  assert.match(run.stdout, /firebase deploy --only hosting,firestore/);
});

function sandbox() {
  const root = mkdtempSync(join(tmpdir(), "restok-demo-"));
  for (const d of ["web/public", "web/functions", "scripts"]) mkdirSync(join(root, d), { recursive: true });
  const here = dirname(fileURLToPath(import.meta.url));
  writeFileSync(join(root, "scripts", "setup.mjs"), readFileSync(join(here, "setup.mjs")));
  writeFileSync(join(root, "web", "firestore.rules.template"), "email == '__HOUSEHOLD_EMAIL__'");
  return root;
}
const demo = (root) => spawnSync(process.execPath, [join(root, "scripts", "setup.mjs"), "--demo"], { input: "", encoding: "utf8" });

test("--demo writes a local emulator setup without asking anything", () => {
  const root = sandbox();
  const run = demo(root);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.equal(JSON.parse(readFileSync(join(root, "web", ".firebaserc"), "utf8")).projects.default, "demo-restok");
  assert.match(readFileSync(join(root, "web", "public", "config.js"), "utf8"), /demo-restok/);
});

test("--demo refuses to overwrite a real project's settings", () => {
  const root = sandbox();
  const config = join(root, "web", "public", "config.js");
  writeFileSync(config, 'export const firebaseConfig = { "projectId": "my-real-project" };');
  const run = demo(root);
  assert.notEqual(run.status, 0);
  assert.match(readFileSync(config, "utf8"), /my-real-project/);
});

test("accepts two-digit regions", () => {
  assert.deepEqual(validateAnswers(answers({ location: "europe-west12" })), []);
});

test("copes with the whole console snippet, and lowercases the email like Firebase does", () => {
  const root = sandbox();
  const snippet = [
    "// Import the functions you need from the SDKs you need",
    'import { initializeApp } from "firebase/app";',
    "// TODO: Add SDKs for Firebase products that you want to use",
    "",
    "// Your web app's Firebase configuration",
    PASTED.trim(),
    "",
    "// Initialize Firebase",
    "const app = initializeApp(firebaseConfig);",
  ].join("\n");
  // then: VAPID (empty), email, people, location
  const input = `${snippet}\n\nHome@Example.com\nSam\nasia-south1\n`;
  const run = spawnSync(process.execPath, [join(root, "scripts", "setup.mjs")], { input, encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.equal(readFileSync(join(root, "web", "firestore.rules"), "utf8"), "email == 'home@example.com'");
  assert.match(readFileSync(join(root, "web", "public", "config.js"), "utf8"), /PEOPLE = \["Sam"\]/);
});
