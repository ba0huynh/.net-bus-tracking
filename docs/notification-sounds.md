# Notification sounds

The user picks a sound on the **Âm báo thông báo** screen (Profile → Notification
sound). The choice is kept on the phone, sent to the server with the phone's push
token, and the server puts it on every push it sends to that phone.

A sound lives in **five places** — three in the mobile app, one in the backend, and
the audio file itself. Miss one and the sound either does not appear, does not
play, or the build fails.

## Adding a sound — checklist

Pick an **id**: lowercase letters, digits and underscores only, e.g. `soft_chime`.
It is used as the file name, so the same rule applies to it (see "Why the name
rules" below). The examples use `soft_chime`.

### Mobile (`mobile/`)

| # | File | What to add |
|---|------|-------------|
| 1 | `assets/sounds/notifications/soft_chime.wav` | The audio file. |
| 2 | `src/features/notification-sound/notification-sound.catalog.ts` | A row in `NOTIFICATION_SOUNDS`: `id: "soft_chime"`, `file: "soft_chime.wav"`, `name: "Soft Chime"` (English fallback), `nameKey: "softChime"` (key of the label), `source: require("../../../assets/sounds/notifications/soft_chime.wav")`. |
| 3 | `app.config.ts` | The path in the `sounds` array of the `expo-notifications` plugin: `"./assets/sounds/notifications/soft_chime.wav"`. This is what copies the file into the native app. |
| 4 | `src/i18n/locales/vi/view.json` and `…/en/view.json` | The label under `notificationSound.sounds.softChime`. |

The Android channel for the sound is created from the catalog automatically
(`registerForPushNotificationsAsync.ts`) — nothing to add there.

### Backend (`backend/`)

| # | File | What to add |
|---|------|-------------|
| 5 | `src/common/notification-sounds.ts` | `soft_chime: "soft_chime.wav"` in `NOTIFICATION_SOUND_FILES`. |

**This one is easy to forget.** The server only sends sounds it lists: an id it does
not know is treated as "no choice" and the push plays the default sound, with no
error anywhere. The id and the file name must match the mobile catalog exactly.
There is no migration — the choice is a plain text column on `device_tokens`.

### Release

6. **Make a new native build** (Android and iOS). The audio files and the Android
   channels are native, so an over-the-air update (`eas update`) does not carry
   them. A phone on an older build keeps the default sound for the new one.
7. Deploy the backend, before or together with the build — otherwise the new id is
   ignored as above.

## The audio file

- **Format**: WAV is the safe choice (PCM, 16-bit). iOS accepts linear PCM, MP3,
  IMA4, µ-law and a-law, in `.wav`, `.aiff` or `.caf`; an MP3 inside a `.mp3` file
  is not on that list, so convert it.
- **Length**: short — 1 to 4 seconds. **iOS refuses a custom sound over 30
  seconds** and plays the default instead; long sounds are also unpleasant on a
  lock screen.
- **Loudness**: similar to the existing ones (peaks around 0.6–0.8 of full scale).
  Play it next to `correct_answer` and `bell` — one that is much quieter will seem
  broken. (`magic_ring` is the quiet one today.)
- **Size**: roughly 100–600 KB each. They all go into the app download.
- **Licence**: only sounds you may ship in a commercial app. The current ones are
  from [Mixkit](https://mixkit.co/free-sound-effects/notification/) (free licence,
  no credit needed). Mixkit's "download" button only gives MP3 previews to a
  script, so they were converted to WAV.

## Why the name rules

Android turns the file name into a resource name (`res/raw/soft_chime`), and a
resource name may only contain `a–z`, `0–9` and `_`. A hyphen, a capital or a
space **fails the Android build**. `mixkit-correct-answer-tone-2870.wav` was
renamed to `correct_answer.wav` for this reason.

## How it works

- **iOS** plays the file the push names (`sound: "soft_chime.wav"`).
- **Android 8+** plays the sound of the channel a push is posted to, and a channel's
  sound **cannot be changed once it exists**. So the app creates one channel per
  sound at start (`sound-<id>`) and the server posts to the one the phone chose
  (`channelId: "sound-<id>"`, built by `pushSoundFor` in the backend).
- The choice is per **phone**, stored on its row in `device_tokens`
  (`notification_sound`). It is sent again after every sign-in and every change
  (`src/features/auth/hooks/auth.context.tsx`), so it follows the account onto the
  phone being used.
- A phone that never chose — or whose sound the server does not know — gets the
  default sound. A push that names its own sound (a silent one, say) keeps it.
- **Web** gets the browser's own sound; these sounds are for the apps only.

## Changing or removing a sound

- **Rename or replace the file**: keep the old id working or accept that phones with
  it saved fall back to the default (the app does this itself for an id that is no
  longer in the catalog). Android channels already created keep the old sound — a
  *new id* is the only way to change what a channel plays, so give a replaced
  sound a new id.
- **Remove a sound**: delete it from the catalog, `app.config.ts` and the labels.
  Leave the backend row in place until old app builds are gone, or those phones
  quietly lose their sound.

## Testing

1. Make a development or preview build and open **Âm báo thông báo** — tapping a
   row previews it in the app (that only tests the file and the catalog row).
2. Pick it, then trigger a real push (a chat message from another account is the
   quickest) with the app in the background. The sound must be the one you picked.
3. Check the server did not drop it: the row for the phone in `device_tokens`
   should have `notification_sound = 'soft_chime'`.
4. On Android, also check *Settings → Apps → JobFling → Notifications*: the sound
   should appear as its own category.
