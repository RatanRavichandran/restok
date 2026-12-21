// Copy to config.js (or run `node scripts/setup.mjs`, which writes it for you). Never commit config.js.

// Firebase console > Project settings > Your apps > Web app.
export const firebaseConfig = {
  apiKey: "PASTE_ME",
  authDomain: "PASTE_ME.firebaseapp.com",
  projectId: "PASTE_ME",
  storageBucket: "PASTE_ME.firebasestorage.app",
  messagingSenderId: "PASTE_ME",
  appId: "PASTE_ME",
};

// The shared household login. Nothing is ever emailed to it; its password is your household
// passcode (Firebase console > Authentication > Users).
export const HOUSEHOLD_EMAIL = "household@example.com";

// Push notifications (optional). Firebase console > Project settings > Cloud Messaging >
// Web Push certificates. Leave empty to run without push (no card needed).
export const VAPID_KEY = "";

// Names on the "Who are you?" screen. Any number of people.
export const PEOPLE = ["Person 1", "Person 2"];
