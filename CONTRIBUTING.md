# Contributing

Small, focused pull requests are welcome.

## Run it locally, no Firebase account needed

Needs Node 22+, `firebase-tools` and Java 25+ (for the emulators).

```bash
node scripts/setup.mjs --demo
cd web
npm install
npm install --prefix functions
npm run emulators
```

In a second terminal:

```bash
cd web
npm run seed
```

Open <http://127.0.0.1:5000>. The passcode is `restok-demo`. A project id starting with `demo-` makes the app talk only to the emulators.

## Tests

| What | Command |
|---|---|
| Web app and function logic | `cd web && npm test` |
| Security rules | `cd web && npm run test:rules` |
| Setup and scrub scripts | `node --test "scripts/*.test.mjs"` |
| Widget | `cd android-widget && ./gradlew testDebugUnitTest` (JDK 17 or 21) |

Add a test that fails before your fix.

## Style

- No build step and no framework in `web/public`. Keep dependencies out unless they earn their place.
- Logic that can be tested goes in a module without Firebase or Android imports.
- [Conventional commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `docs:`, `chore:`, `test:`.

## Before you push

```bash
node scripts/scrub-check.mjs
```

It looks for keys, real project addresses and build output. Put your own private words (names, project id) in `.scrub-private`, one per line. That file is git-ignored.

Maintainers: see [docs/RELEASING.md](docs/RELEASING.md).
