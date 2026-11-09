# Push notifications in the web app

A browser that allowed notifications gets them like the phones do — with the tab
closed, as long as the browser itself is running.

```
web app ──allow──▶ FCM registration token ──▶ POST /notification-tokens (type "web")
backend  NotificationService.send ──▶ FCM ──▶ browser ──▶ service worker ──▶ notification
```

## Setting it up (once)

1. **Firebase console** → the `jobslucent-511ae` project → *Project settings* →
   *General* → *Your apps*. Add a **Web app** if there is none, and copy its config.
2. *Project settings* → *Cloud Messaging* → *Web Push certificates* →
   **Generate key pair**. The public key is the VAPID key.
3. Put the five values in the web build's environment (see `.env.example`):
   `EXPO_PUBLIC_FIREBASE_API_KEY`, `_PROJECT_ID`, `_MESSAGING_SENDER_ID`, `_APP_ID`,
   `_VAPID_KEY`. They are public identifiers, not secrets, and are inlined at build
   time — set them where `npm run export:web:prod` runs (and in `.env.prod`).
4. Rebuild and redeploy the web app. Nothing to change on the backend: it already
   sends with the FCM service account (`FCM_*` in its `.env`).

Without those values the web app shows no browser-notification option at all.

## What the user sees

*Profile* → **Thông báo trên trình duyệt / Browser notifications** (web only).
Tapping it asks the browser for permission. Once allowed, the app registers by
itself on every visit. If the browser has it blocked, the row says so and explains
where to allow it — only the browser's own settings can undo a block.

The app never asks on load: browsers hide later requests from sites that do.

## Where things are

- `public/firebase-messaging-sw.js` — the service worker; served from the site
  root. It draws the notification and opens the screen on tap.
- `src/features/web-push/web-push.web.ts` — permission, registration, token.
  `web-push.ts` is the empty native stand-in.
- `src/hooks/contexts/notification.context.tsx` — `webPushToken`, `webPushStatus`,
  `enableWebPush`.
- `src/features/auth/hooks/auth.context.tsx` — sends the token with the session,
  and removes it on sign-out.
- Backend: `sendWebPush` in `common/lib/fcm.ts`, `sendToBrowsers` in
  `modules/notification/notification.service.ts`. Tokens are `device_tokens` rows
  of type `web`; ones FCM reports as gone are deleted.

## Limits

- **iPhone / iPad**: Safari only allows web push for a site added to the Home
  Screen (iOS 16.4+). In a normal tab the option shows as unsupported.
- **Sound**: the browser plays its own; the custom sounds are for the apps.
- A push that arrives while the page is open and focused shows no notification —
  the app refreshes its notification list instead.
- Silent pushes (no title or body) are not sent to browsers.
