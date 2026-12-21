# Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Tap does nothing | NFC off or screen locked. Unlock and slide the phone to find the antenna. |
| Works on a table, not on the fridge | Metal is detuning the tag. Use on-metal tags, ferrite or a 4–5 mm spacer. |
| Passcode screen on every tap | That browser is not signed in. Sign in once and choose to always open links with Restok. |
| Wrong or duplicated item | The tag spells it differently ("Tomato" and "Tomatoes"). Rewrite the tag. |
| Two adds from one tap | Repeat reads within 4 seconds are ignored. Pull the phone away after the vibration. |
| Blank page after deploy | `web/public/config.js` is missing or wrong. Run `node scripts/setup.mjs`, then deploy again. |
| "Wrong passcode" but it is right | The user in Authentication → Users must match the household email in `config.js`. |
| Signed in, but the list is empty and nothing saves | The household email does not match the one in the deployed rules. Run setup again, then `firebase deploy --only firestore`. |
| No notifications | Push needs the key and the deployed function. Tap 🔔, allow notifications, turn off battery restrictions for Chrome, check `firebase functions:log`. |
| Notified about your own add | Two phones are set to the same person. |
| First functions deploy fails on Eventarc or Pub/Sub | Normal on new projects. Wait about 5 minutes, then `firebase deploy --only functions`. |
| Functions deploy fails on region | Setup needs the database's real location. Run it again and check the console. |
| Tag write fails with `NotAllowedError` | Reload `tags.html`, allow NFC, tap Write, then touch the tag. |
| Widget: "Signed in, but could not read the list" | Wrong project ID or household email, or the rules are not deployed. |
| Widget shows old items | It refreshes about every 30 minutes. Tap the refresh icon. |
