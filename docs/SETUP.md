# Setup

About 30 minutes, plus waiting for NFC tags to arrive (order them first, see [HARDWARE.md](HARDWARE.md)).

## 1. Create the Firebase project

All of this is in the [Firebase console](https://console.firebase.google.com) with a Google account.

### 1.1 Project
**Create a project**, give it a name, turn Google Analytics off. Note the **Project ID**.

### 1.2 Web app
Project home → the **`</>` (Web)** icon → any nickname → leave "Firebase Hosting" unticked → **Register app**. Keep the `const firebaseConfig = { ... }` block: you paste it into the setup script.

### 1.3 Household login
1. **Build → Authentication → Get started**.
2. **Sign-in method** → **Email/Password** → enable the first toggle → **Save**.
3. **Users → Add user**: email `household@example.com` (nothing is ever sent to it), password = your **household passcode**. Use 8 or more characters.
4. **Settings → User actions** → untick **Enable create (sign-up)** → Save.

### 1.4 Database
**Build → Firestore Database → Create database** → Standard edition → pick a location close to home → **Production mode**.

Note the location ID (for example `nam5`, `eur3`, `asia-south1`). **It cannot be changed later.**

### 1.5 Push notifications (optional)
Skip this to run without a card.
1. Upgrade the project to the **Blaze** plan (bottom left of the console) and set a budget alert.
2. **Project settings → Cloud Messaging → Web Push certificates → Generate key pair**. Copy the key.

## 2. Configure

Install [Node.js](https://nodejs.org) 22 or newer, then:

```bash
npm install -g firebase-tools
firebase login
git clone https://github.com/RatanRavichandran/restok
cd restok
node scripts/setup.mjs
```

The script asks for the config block, the push key (empty for none), the household email, your names and the database location. It writes four git-ignored files: `web/public/config.js`, `web/.firebaserc`, `web/firestore.rules` and `web/functions/config.json`. Run it again to change anything.

## 3. Deploy

Without push:

```bash
cd web
firebase deploy --only hosting,firestore
```

With push:

```bash
cd web
npm install --prefix functions
firebase deploy
```

- Answer **yes** if asked to enable APIs or set a container cleanup policy.
- The first functions deploy often fails with an Eventarc or Pub/Sub permission error on a new project. **Wait about 5 minutes**, then `firebase deploy --only functions`.

Your app is at `https://YOUR-PROJECT.web.app`. Open it, enter the passcode, add an item.

## 4. Each phone

1. Open the app address in **Chrome**.
2. Enter the passcode, then tap your name.
3. **⋮ → Add to Home screen → Install**.
4. Open it from the home screen and, if you set up push, tap **🔔 Notify me → Allow**.

## 5. NFC tags

A tag just stores a link such as `https://YOUR-PROJECT.web.app/?add=Milk`. One tag, one product.

1. Turn NFC on in the phone's settings.
2. In **Chrome** (not the installed app) open `https://YOUR-PROJECT.web.app/tags.html`.
3. Type the product name, tap **Write to tag**, hold the phone against a blank sticker.
4. **Label the sticker straight away.** Use **Read / verify tag** to check it.

If the page cannot write, use the **Copy link** button and write the link with an app such as NFC Tools (Write → Add a record → URL).

Tap a tag with the screen on and unlocked. Android may ask what to open the link with the first time: pick Restok and "Always". Mounting advice is in [HARDWARE.md](HARDWARE.md).

## 6. Android widget

1. Download `restok-x.y.z.apk` from the repository's [Releases](../../../releases) page, or [build it](#build-the-widget-yourself). Android will ask you to allow installing unknown apps.
2. Open **Restok** and enter the `apiKey` and `projectId` from your config, the household email, your app address and the passcode.
3. Long-press the home screen → **Widgets → Restok**.

Only a sign-in token is kept on the phone, never the passcode.

### Build the widget yourself

With Android Studio: open the `android-widget` folder, then **Build → Generate App Bundles or APKs → Generate APKs** (recent versions hide the menu behind the ☰ icon).

From a terminal, with JDK 17 or 21 and the Android SDK: `cd android-widget && ./gradlew assembleDebug`. The APK is in `app/build/outputs/apk/debug/`.
