# Over-the-air updates

JavaScript-only changes can reach installed apps without a store release.
Right now that runs on **EAS Update** (`expo-updates`). **Codemagic Patch** is
switched off and comes back when EAS's free update limit is reached — see the
last section.

## How EAS Update is set up

- `app.config.ts` has `updates.url` (the EAS project), `runtimeVersion` and a
  start-up setting, and `eas.json` gives each build profile a channel:

  | Build profile | Channel       | API                      |
  | ------------- | ------------- | ------------------------ |
  | `development` | `development` | dev                      |
  | `preview`     | `preview`     | dev                      |
  | `production`  | `production`  | production               |

- **Runtime version = the app `version`** (`runtimeVersion.policy: "appVersion"`).
  An update only reaches builds with the same version. So after anything native
  (a new package, a changed plugin or permission) make a **new build with a new
  `version`** before publishing; JavaScript-only changes can go out as an update.
- The app asks for an update as it opens, starts at once with the bundle it
  already has, and uses a newer one from the **next launch** — nobody is
  restarted mid-shift or mid-call. No code is needed for that.
- Debug builds (`expo run:android`, a development client) never fetch updates:
  they load from Metro. Test with a release build.
- **Builds made before `expo-updates` was added cannot receive updates.** Make one
  new build first.

## Publishing an update

From the `mobile` folder, signed in (`npx eas-cli login`):

```
npm run update:production -- --message "what changed"
npm run update:preview    -- --message "what changed"
```

Add `--platform android` or `--platform ios` to publish to one only.

**Use the scripts, not a bare `eas update`.** The JavaScript is bundled on your
computer, and the `env` blocks in `eas.json` only apply to EAS *builds*. A bare
`eas update` would bundle with your local `.env` — the dev API. `update:production`
loads `.env.prod` first (API and `EXPO_PUBLIC_NODE_ENV=production`) through
`scripts/with-env.js`, and prints the API it is using before it starts. Check
that line.

Roll back by publishing the previous good version again
(`npx eas-cli update:republish`) or with `npx eas-cli update:rollback`.

### Builds that are not made by EAS

`eas.json`'s `channel` is only applied by EAS Build. A release APK or AAB built
with Gradle on your own machine has no channel, so it receives nothing until you
set one in `app.config.ts`:

```ts
updates: { ..., requestHeaders: { "expo-channel-name": "production" } },
```

## Switching back to Codemagic Patch

Patch and `expo-updates` cannot live in the same app. To switch:

1. `npm uninstall expo-updates`.
2. In `app.config.ts`: delete `runtimeVersion` and `updates`, and uncomment the
   `PATCH` constant at the top and the `@codemagic/react-native-patch` entry in
   `plugins`. Keep `extra.eas.projectId`.
3. In `src/app/_layout.tsx`: uncomment the `@codemagic/react-native-patch` import
   and the `sync` effect.
4. Make a **new native build** — builds with `expo-updates` cannot receive Patch
   updates, and the other way round.
5. Publish with `cmpatch release-react`, targeting the app `version`. The Patch
   deployment keys are the `PATCH_*` values in `app.config.ts`.

The `channel` lines in `eas.json` and the two `update:*` scripts can stay; they
do nothing without `expo-updates`.
