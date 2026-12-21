# Releasing

## One time: create the signing key

Android only updates an app signed with the same key. **Back the keystore up somewhere safe.** If it is lost, users have to uninstall and reinstall. Keep it outside this folder.

```bash
keytool -genkeypair -v -keystore restok-release.keystore -alias restok -keyalg RSA -keysize 4096 -validity 10000
```

`keytool` ships with any JDK. Then add four repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `KEYSTORE_BASE64` | the keystore file, base64 encoded |
| `KEYSTORE_PASSWORD` | the password you chose |
| `KEY_ALIAS` | `restok` |
| `KEY_PASSWORD` | the key password |

## Each release

1. Move the notes in `CHANGELOG.md` under the new version.
2. Run `node scripts/scrub-check.mjs`.
3. Tag and push: `git tag v1.0.0 && git push origin v1.0.0`.

The release workflow runs the tests, builds the signed APK and publishes the GitHub Release.
