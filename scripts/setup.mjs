#!/usr/bin/env node
// Writes the per-household files. Needs Node 20+, no dependencies. Run: node scripts/setup.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath, pathToFileURL } from "node:url";

const KEYS = ["apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"];
// Multi-region Firestore locations are not function regions.
// https://firebase.google.com/docs/functions/locations
const MULTI_REGION = { nam5: "us-central1", nam7: "us-central1", eur3: "europe-west1" };

export function parseFirebaseConfig(text) {
  const config = {};
  for (const key of KEYS) {
    const m = text.match(new RegExp(`["']?\\b${key}\\b["']?\\s*:\\s*["']([^"']*)["']`));
    if (m) config[key] = m[1];
  }
  return config;
}

export function functionRegion(location) {
  return MULTI_REGION[location] ?? location;
}

export function validateAnswers({ firebaseConfig, householdEmail, people, location }) {
  const errors = [];
  for (const key of KEYS) {
    const value = firebaseConfig[key];
    if (!value || value.startsWith("PASTE")) errors.push(`Firebase config is missing ${key}`);
  }
  if (!/^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(householdEmail)) {
    errors.push(`Not a usable email: ${householdEmail}`);
  }
  if (!people.length) errors.push("Enter at least one name");
  if (!/^(nam5|nam7|eur3|[a-z]+-[a-z]+\d+)$/.test(location)) {
    errors.push(`Unknown Firestore location: ${location} (examples: nam5, eur3, asia-south1)`);
  }
  return errors;
}

export function renderRules(template, email) {
  return template.replaceAll("__HOUSEHOLD_EMAIL__", email);
}

function renderConfig({ firebaseConfig, householdEmail, vapidKey, people }) {
  return `// Written by scripts/setup.mjs. Never commit this file.
export const firebaseConfig = ${JSON.stringify(firebaseConfig, null, 2)};
export const HOUSEHOLD_EMAIL = ${JSON.stringify(householdEmail)};
export const VAPID_KEY = ${JSON.stringify(vapidKey)};
export const PEOPLE = ${JSON.stringify(people)};
`;
}

async function ask() {
  const rl = createInterface({ input: process.stdin });
  const lines = rl[Symbol.asyncIterator]();
  const next = async () => {
    const { value, done } = await lines.next();
    if (done) throw new Error("Input ended before all questions were answered");
    return value;
  };
  const question = async (text, fallback = "") => {
    process.stdout.write(`${text}${fallback ? ` [${fallback}]` : ""}: `);
    let line = await next();
    // Skip code left over from pasting the console's whole snippet.
    while (/^\s*(\/\/|\/\*|import\s|const\s|<\/?script)/.test(line)) line = await next();
    return line.trim() || fallback;
  };

  console.log("Paste the firebaseConfig block from the Firebase console, then press Enter on an empty line:");
  let block = "";
  for (;;) {
    const line = await next();
    // Done at the first empty line after the config object. Two empty lines give up waiting for one.
    if (!line.trim() && (/apiKey[^}]*\}/.test(block) || /\S[\s\S]*\n\n$/.test(block))) break;
    block += line + "\n";
  }
  const answers = {
    firebaseConfig: parseFirebaseConfig(block),
    vapidKey: await question("Web Push key pair (empty = no push notifications)"),
    householdEmail: (await question("Household login email", "household@example.com")).toLowerCase(),
    people: (await question("Names, comma separated", "Person 1, Person 2"))
      .split(",").map((p) => p.trim()).filter(Boolean),
    location: (await question("Firestore location (must match the console)")).toLowerCase(),
  };
  rl.close();
  return answers;
}

// Settings for `firebase emulators:start`: nothing here reaches the internet.
const DEMO = {
  firebaseConfig: Object.fromEntries(KEYS.map((k) => [k, "demo-restok"])),
  vapidKey: "",
  householdEmail: "household@example.com",
  people: ["Person 1", "Person 2"],
  location: "us-central1",
};

function hasRealSettings(path) {
  return existsSync(path) && !/"?projectId"?\s*:\s*"demo-/.test(readFileSync(path, "utf8"));
}

async function main() {
  const web = fileURLToPath(new URL("../web/", import.meta.url));
  const demo = process.argv.includes("--demo");
  if (demo && hasRealSettings(web + "public/config.js")) {
    console.error("web/public/config.js holds a real project. Move it aside before using --demo.");
    process.exitCode = 1;
    return;
  }
  if (!demo && existsSync(web + "public/config.js")) console.log("Note: existing settings will be replaced.\n");
  const answers = demo ? DEMO : await ask();
  const errors = validateAnswers(answers);
  if (errors.length) {
    console.error("\nNothing was written:\n- " + errors.join("\n- "));
    process.exitCode = 1;
    return;
  }

  const { projectId } = answers.firebaseConfig;
  const template = readFileSync(web + "firestore.rules.template", "utf8");
  writeFileSync(web + "public/config.js", renderConfig(answers));
  writeFileSync(web + ".firebaserc", JSON.stringify({ projects: { default: projectId } }, null, 2) + "\n");
  writeFileSync(web + "functions/config.json", JSON.stringify({ region: functionRegion(answers.location) }, null, 2) + "\n");
  writeFileSync(web + "firestore.rules", renderRules(template, answers.householdEmail));

  if (demo) {
    console.log("Demo settings written. Next: cd web && npm run emulators  (see CONTRIBUTING.md)");
    return;
  }
  const deploy = answers.vapidKey
    ? "  npm install --prefix functions\n  firebase deploy"
    : "  firebase deploy --only hosting,firestore";
  console.log(`
Done. Before deploying, check the Firebase console:
  - Authentication > Users has ${answers.householdEmail} (its password is your passcode)
  - Authentication > Settings > User actions: "Enable create (sign-up)" is off

Then:
  cd web
${deploy}

Your app: https://${projectId}.web.app
Program NFC tags: https://${projectId}.web.app/tags.html`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
