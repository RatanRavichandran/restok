# Restok

![Tapping a fridge tag adds the item, and it shows up on a second phone](docs/img/demo.gif)

<sub>The real app running on local emulators. The tag tap is simulated.</sub>

**Run out of milk? Tap the fridge.** Tap your phone on an NFC sticker and the item lands on a shared household shopping list, live on everyone's phone. Self-hosted on your own Firebase project.

Runs on Firebase's free tier **with no card**. Push notifications are the one optional extra that needs the pay-as-you-go plan (a card, though a household's usage normally stays within the free quota).

## What you get

- **Tap to add.** One tag per product. Tap again for one more.
- **One live list** on every phone, installable as an app, usable offline in the shop.
- **Push alerts** (optional) to everyone except whoever added the item.
- **Android home-screen widget** showing what still needs buying.

## How it works

```
 NFC tag on fridge ──tap──▶ phone opens  https://YOUR-APP.web.app/?add=Milk
                                   │
                          (installed web app, already signed in)
                                   ▼
                  Firestore (cloud database) ◀──real-time──▶ everyone's phone
                                   │
                  Cloud Function ──▶ push notification to the other phones (optional)
```

## Quickstart

1. **Create a Firebase project** with a web app, Email/Password sign-in, one household user and a Firestore database ([click-by-click](docs/SETUP.md#1-create-the-firebase-project)).
2. **Clone and configure**
   ```bash
   git clone https://github.com/RatanRavichandran/restok
   cd restok
   node scripts/setup.mjs
   ```
3. **Deploy** (needs `npm install -g firebase-tools` and `firebase login`)
   ```bash
   cd web
   firebase deploy --only hosting,firestore
   ```
4. **On each phone**, open `https://YOUR-APP.web.app` in Chrome, enter the passcode, pick a name, then *Add to Home screen*.
5. **Write your tags** at `https://YOUR-APP.web.app/tags.html` and stick them on the fridge.

Full guide, including push notifications and the widget: **[docs/SETUP.md](docs/SETUP.md)**. Stuck? [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## Screenshots

| Shopping list | Tag writer |
|---|---|
| ![Shopping list](docs/img/app.png) | ![Tag writer](docs/img/tags.png) |

## Hardware

- NFC stickers, **NTAG213 or NTAG215**, 25 mm
- For steel fridges, **on-metal** tags or a ferrite sheet, or they will not read
- Android phones with NFC

More in [docs/HARDWARE.md](docs/HARDWARE.md).

## Cost and privacy

The list lives in **your** Firebase project. There is no Restok server and no analytics. Access is one shared household passcode; read [SECURITY.md](SECURITY.md) for what that does and does not protect.

## Limitations

- **Android only** for writing tags and for the widget. iPhone is untested.
- The widget is **not instant**: it refreshes about every 30 minutes and when you tap refresh.
- One shared login: anyone with the passcode can edit everything.
- Hobby project with best-effort support.

## Roadmap

iPhone support, multiple lists, check-off from the widget, QR code widget setup, Home Assistant webhook, per-person permissions.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). You can run everything locally with no Firebase account.

[MIT licence](LICENSE)
