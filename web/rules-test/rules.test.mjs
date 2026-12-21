// Run with: npm run test:rules   (needs Java 21+ and firebase-tools)
import { test, before, after } from "node:test";
import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment, assertFails, assertSucceeds,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";

const EMAIL = "household@example.com";
const file = process.env.RULES_FILE || "firestore.rules.template";
const rules = readFileSync(file, "utf8").replaceAll("__HOUSEHOLD_EMAIL__", EMAIL);
let env;

before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-restok", firestore: { rules } });
});
after(() => env.cleanup());

const as = {
  signedOut: () => env.unauthenticatedContext().firestore(),
  household: () => env.authenticatedContext("home", { email: EMAIL }).firestore(),
  stranger: () => env.authenticatedContext("x", { email: "stranger@example.com" }).firestore(),
  anonymous: () => env.authenticatedContext("anon").firestore(),
};

for (const col of ["items", "devices"]) {
  test(`household account can read, write and delete ${col}`, async () => {
    const ref = doc(as.household(), col, "a");
    await assertSucceeds(setDoc(ref, { n: 1 }));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(deleteDoc(ref));
  });
  for (const who of ["signedOut", "stranger", "anonymous"]) {
    test(`${who} cannot read or write ${col}`, async () => {
      await assertFails(getDoc(doc(as[who](), col, "a")));
      await assertFails(setDoc(doc(as[who](), col, "a"), { n: 1 }));
    });
  }
}

test("every other collection is closed, even to the household", async () => {
  await assertFails(setDoc(doc(as.household(), "other", "a"), { n: 1 }));
});
