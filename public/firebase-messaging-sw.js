/*
 * Service worker for push notifications in the web app.
 *
 * Registered by src/features/web-push/web-push.web.ts, and served from the root
 * of the site (expo export copies public/ there) because a service worker can
 * only act for the paths under it. It runs with the tab closed: the browser
 * wakes it for a push, and it draws the notification.
 *
 * It does not use the Firebase SDK: a push from FCM is plain Web Push, and
 * reading its JSON here keeps the worker free of a version that has to match
 * the app's. The server sends a `notification` block (title, body, icon) and
 * `data.screen`, the in-app path to open on tap — see sendWebPush in the backend.
 */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {};
  }
  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || data.title;
  const body = notification.body || data.body;
  // Nothing to say is nothing to show — but a push must always show something
  // or the browser adds its own "updated in the background" notice.
  if (!title && !body) return;

  const fcmOptions = payload.fcmOptions || payload.fcm_options || {};
  event.waitUntil(
    self.registration.showNotification(title || "JobFling", {
      body: body || "",
      icon: notification.icon || "/favicon.ico",
      data: { link: fcmOptions.link, screen: data.screen },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { link, screen } = event.notification.data || {};
  // Our own origin whatever the server wrote: the screen is a path in this app.
  const url =
    typeof screen === "string" && screen.startsWith("/")
      ? self.location.origin + screen
      : link || self.location.origin + "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find((w) => w.url.startsWith(self.location.origin));
        if (open) return open.focus().then(() => open.navigate(url));
        return self.clients.openWindow(url);
      }),
  );
});
