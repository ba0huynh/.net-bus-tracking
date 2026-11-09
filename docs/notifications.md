# Notifications

The in-app notification list — the bell icon, its badge, and the row a user taps.

This is **separate from push**. A push is delivered by Expo and is gone once dismissed;
these endpoints read the rows kept in the database. They are now written from the same
place, so what a user is pushed is what they later find in the list — **including when
they have no device token, or push failed.** The list no longer depends on delivery.

All endpoints require auth and are scoped to the signed-in user.

---

## Endpoints

| | |
|---|---|
| `GET /notifications` | the list, newest first |
| `GET /notifications/:id` | one notification |
| `GET /notifications/unread-count` | the badge number |
| `GET /notifications/read?id=` | mark one read, or all |

### GET /notifications

```
GET /notifications?limit=50
→ 200
[
  {
    "id": "f609577c-…",
    "createdAt": "2026-08-28T07:42:41.699Z",
    "title": "Bạn đã được duyệt vào công việc",
    "message": "Phục vụ quán cà phê",
    "data": { "screen": "/jobs/1d5f…" },
    "is_read": false,
    "isGlobal": false
  }
]
```

Returns notifications addressed to you **and** every global one (see
[Global notifications](#global-notifications)). `userId` is gone from the payload — a
notification is no longer one user's copy.

| Param | Type | Default |
|---|---|---|
| `limit` | int 1–200 | `100` |

**Newest first** by `createdAt`. No cursor yet — `limit` is the only control, and past 200
rows are unreachable. Ask if a user needs deeper history.

```ts
type Notification = {
  id: string
  createdAt: string          // ISO 8601, UTC
  title: string | null       // the heading
  message: string | null     // the body; may contain \n
  data: { screen?: string } | null
  is_read: boolean           // yours, not anyone else's
  isGlobal: boolean          // true = sent to everybody
}
```

Three things to code defensively around:

- **`is_read` is snake_case** while everything beside it is camelCase. That is the column
  name showing through — the API really does send `is_read`.
- **`title` and `message` are both nullable**, and at least one is always present, but not
  necessarily the one you expect. Render `title ?? message` as the headline and the other
  as the second line when it is there.
- **`message` can contain newlines** (`\n📅 28/08 11:00 - 15:00`). Render them; do not
  collapse to one line.

### Global notifications

A notification with `isGlobal: true` was not sent to anyone in particular — it is
addressed to every user, and everyone sees the same one. Announcements, maintenance
notices, release notes.

Everything else about it is normal: it appears in the list in date order, `is_read` is
still **yours alone** (marking it read does not mark it read for anybody else), and it
counts toward your badge until you do.

Two consequences worth knowing:

- **Its text can change after you have seen it.** Global notifications are stored once,
  not copied per user, so the backend can correct a typo or repoint a link and every
  reader gets the corrected version on the next fetch. Do not treat a cached row as
  immutable — re-render from what the server last returned rather than from your first
  copy.
- **A global one can predate your account.** Order by `createdAt` as normal; do not assume
  the oldest row in your list is from when you signed up.

You cannot tell from the API who else received a targeted notification, and you do not
need to — you only ever see your own.

### Navigation — `data.screen`

`data` is the push's payload, stored verbatim, and `data.screen` is where tapping the row
should go:

| `screen` | Goes to |
|---|---|
| `/jobs/{jobId}` | job detail (worker side) |
| `/shifts/{shiftId}` | shift detail (worker side) |
| `/employer/shifts/{shiftId}` | shift roster (employer side) |
| `employer/jobs/{jobId}/workers` | job worker list (employer side) — note: **no leading slash** on this one |

**`data` can be null and `screen` can be missing.** A row without one is not tappable —
render it without the chevron rather than navigating nowhere. Every notification written
before this change has `data: null`, because the old rows never recorded which shift they
were about and it cannot be recovered. Those rows are permanently non-tappable; new ones
are fine.

Treat `screen` as a hint you route yourself, not a URL to trust — match it against your
known routes and ignore anything unrecognised, so an unknown value cannot push a broken
screen.

### GET /notifications/:id

```
GET /notifications/f609577c-…
→ 200   the same object as one list row
→ 404   { "message": "Notification not found" }
```

**404 covers both "no such id" and "not visible to you"**, deliberately, so an id
addressed to another account cannot be probed. Treat it as gone and drop the row locally.

Reading the detail does **not** mark it read.

### GET /notifications/unread-count

```
→ 200 { "count": 10 }
```

Use this for the badge. Counting `is_read === false` over a fetched page undercounts
anyone with more unread than your `limit`.

### GET /notifications/read

```
GET /notifications/read?id=f609577c-…   → 200 "done"   marks that one read
GET /notifications/read                 → 200 "done"   marks ALL read
```

**Omitting `id` marks everything read.** It is one dropped query param away from the
single-row call — make sure an undefined id cannot silently become "mark everything".

It is a `GET` that mutates. Keep it away from prefetchers and automatic GET-retry, and do
not parse the body: it is the literal text `"done"`, not JSON. It returns 200 either way,
so call it optimistically — flip the row locally and do not await.

---

## What now appears in the list

Previously **only one event** was stored: a worker being approved onto shifts. Everything
else pushed and vanished. Now every user-facing notification is kept.

### To the worker

| Event | Title |
|---|---|
| Approved onto a job | Bạn đã được duyệt vào công việc |
| Approved onto shifts | Bạn đã được duyệt {shift} |
| Shift application not approved | Đơn đăng ký ca chưa được duyệt |
| Removed from a shift | Bạn đã được cho ra khỏi ca làm |
| Leave request granted | Xin nghỉ được duyệt |
| A new job matches their job alert | JobFling - việc mới |
| ID verification approved | Tài khoản của bạn đã được xác minh |
| ID verification rejected | Tài khoản của bạn đã bị từ chối xác minh |
| Credit top-up completed | Hoàn thành giao dịch, Số dư của bạn {n} |

### To the employer

| Event | Title |
|---|---|
| Worker applied to a job | Người đăng ký việc mới |
| Worker applied to a shift | Người đăng ký ca mới |
| Worker confirmed a shift | {name} xác nhận ca làm |
| Worker left a shift | Nhân sự rời ca làm |
| Worker requested to leave a shift | Yêu cầu xin rời ca |
| Worker left the job | {name} đã rời công việc |

Employers in an organisation attached to the job receive the shift-leave ones too. When
several people are notified of the same event they now share **one** notification, each
with their own read state — so it reads once per person, and correcting its text corrects
it for all of them.

### Deliberately **not** stored

- **Chat messages.** Chat has its own inbox and unread counts; mirroring every message
  here would bury everything else. Keep using the chat push for those.
- **Call control pushes** (`endCall`). Silent messages that tell the app to drop the call
  UI — nothing for a human to read later.

If you see a push arrive with no matching list row, it is one of these two.

### Notifications that do not exist yet

Nothing is sent when an employer **denies a job application** or **removes a worker from a
job** (as opposed to from a shift, which does notify). If those matter for the worker
experience, they need adding backend-side.

---

## Suggested implementation

**Badge.** `GET /notifications/unread-count` on foreground and after each push arrives.

**List screen.** `GET /notifications?limit=50` on open; pull-to-refresh re-fetches. Server
sorts, so render in the order received. Row = `title` bold, `message` beneath,
relative time, unread dot from `is_read`, chevron only when `data?.screen` exists.

**Tap.** Route on `data.screen`, mark read optimistically, fire `/read?id=`, decrement the
badge.

**On push received.** Use the push's own payload for the toast and for navigation — it
carries the same `title`, `body` and `data`. Then refresh `unread-count`, and the list if
it is on screen. Do not synthesise a list row from the push: the server already wrote one,
and yours would have an invented id and duplicate it.

**Errors.**

| Status | Meaning | Do |
|---|---|---|
| 400 | `limit` outside 1–200 | Fix the request |
| 401 | no or expired token | Normal auth refresh |
| 404 | on `/:id` — no such notification for this user | Remove from the local list |
