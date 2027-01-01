# The apps

Both apps carry the whole game inside them and open it in a window of their own. Maps, real weather, live traffic and flying
together still need the internet. The website's files are the source: `files.js` copies them in, and each app adds one small script, `app.js`.

- **Windows**: `cd apps/windows`, `npm install`, `npm run dist`. The installer appears in `dist/`. `npm start` runs it without installing.
- **Android**: needs the Android SDK (`ANDROID_HOME`). `cd apps/android`, then
  `gradle assembleRelease bundleRelease -PkeyFile=/path/to/halden-key.jks -PkeyPass=...`.
  The `.apk` installs on a phone; the `.aab` is what Google Play takes. Every update must be signed with the same key, so keep it
  safe and never put it in this repository.

For a new version, raise `version` in `windows/package.json`, and `versionCode` and `versionName` in `android/app/build.gradle`.
The apps do not update themselves. The server lets both of them in by their addresses: `app://halden` and `https://game.halden.invalid`.
