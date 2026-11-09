# Employer detail — mobile integration

**Endpoint:** `GET /users/:userId/employer`
**Auth:** optional — see below.
**Server:** [`user-employer.service.ts`](../src/modules/user/services/user-employer.service.ts)

The screen a worker sees before deciding whether to apply: is this employer real, what
have they posted before, and have I worked with them already.

`:userId` is the **employer's user id** — the `userId` on a job, or `employerId` where
another endpoint hands you one.

---

## 1. Signed in vs signed out

The endpoint works either way, but two keys are about *the viewer* and are `null`
without a session:

| Key | Signed out | Signed in |
|---|---|---|
| `relationship` | `null` | `{ isFollowing, isMuted, isBlocked, isBlockedBy }` |
| `myHistory` | `null` | `{ jobsJoined, shiftsWorked, jobs }` |

`null` means **"we don't know"**, not "no relationship". Do not render an unfollowed
state from `null` — render a signed-out state, or send the session.

Only failure case: **`404 { "message": "Employer not found" }`** for an unknown id.

---

## 2. The response

```jsonc
{
  "employer": {
    "id": "d8b48f95-…",
    "name": "HTBao",
    "username": "htbAo38624",
    "displayUsername": "htbAo38624",
    "image": "https://…",
    "idVerified": false,
    "allowDirectMessages": true,
    "deletedAt": null
  },
  "rating":       { "count": 0, "average": null },
  "relationship": { "isFollowing": false, "isMuted": false, "isBlocked": false, "isBlockedBy": false },
  "jobPosts": [
    {
      "id": "1d5f4143-…",
      "title": "Gdgdgd",
      "description": null,
      "createdAt": "2026-08-27T08:51:32.168Z",
      "shiftCount": 11,
      "lastShiftAt": "2026-09-18T18:00:00.000Z"
    }
  ],
  "myHistory": {
    "jobsJoined": 1,
    "shiftsWorked": 0,
    "jobs": [ { "id": "1d5f4143-…", "title": "Gdgdgd", "status": null, "shiftsWorked": 0 } ]
  }
}
```

### `employer`

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Use for follow, chat, and reviews. |
| `name` | `string` | Display name. |
| `username` | `string` | Unique handle. |
| `displayUsername` | `string` | The cased version — **show this one**. |
| `image` | `string` | Always a full URL, with a default avatar fallback. Never null. |
| `idVerified` | `boolean` | **Drive the verified badge from this.** An unverified employer is a legitimate caution to surface. |
| `allowDirectMessages` | `boolean` | Gate the "Message" button on it. |
| `deletedAt` | `string \| null` | Non-null means the account is soft-deleted. Show a tombstone rather than an apply flow. |

### `rating`

```jsonc
{ "count": 12, "average": 4.67 }
```

`average` is a **number or `null`** — `null` when `count` is 0. Do not render zero stars
for an unrated employer; show "no reviews yet". Already rounded to 2 decimals, so no
client-side maths. Full reviews are at `GET /users/:userId/reviews`.

### `relationship` — the viewer's link to this employer

| Field | Meaning |
|---|---|
| `isFollowing` | The viewer follows them. |
| `isMuted` | The viewer muted them. |
| `isBlocked` | **The viewer blocked the employer.** |
| `isBlockedBy` | **The employer blocked the viewer.** |

Both directions are returned deliberately. `isBlockedBy` is the one that changes
behaviour: the viewer cannot usefully message or apply, and it is not something they can
undo. Handle it distinctly from `isBlocked`, which they set themselves and can reverse
via `PUT /users/:userId/relationship`.

### `jobPosts` — posting history

Public jobs only, newest first, capped at 20.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Job id — link to the job screen. |
| `title` | `string \| null` | **Nullable.** Jobs can be created untitled. |
| `description` | `string \| null` | Nullable. |
| `createdAt` | `string` | ISO 8601 UTC. |
| `shiftCount` | `number` | How many shifts that job has ever had. A useful size signal. |
| `lastShiftAt` | `string \| null` | Start time of the latest shift, `null` when the job has none. |

This is the "are they active and real" signal: an employer with several posts and
non-zero `shiftCount` has actually run work, not just listed it.

### `myHistory` — the viewer's own record with them

```jsonc
{ "jobsJoined": 1, "shiftsWorked": 0, "jobs": [ { "id", "title", "status", "shiftsWorked" } ] }
```

- `jobsJoined` — how many of this employer's jobs the viewer is on.
- `shiftsWorked` — **confirmed shifts that have already ended**, summed across them.
  Attendance, not applications. `jobsJoined: 3, shiftsWorked: 0` means they signed up
  but never worked.
- `jobs[].status` — `"pending" | "joined" | null`. **`null` is common**: invited, or a
  row without a status set. It is not the same as `pending`.
- `jobs[].shiftsWorked` — the same count, per job.

Use it for a "you've worked with them before" badge, and to skip the apply prompt on a
job they are already on.

---

## 3. Suggested screen

1. **Header** — `employer.image`, `employer.name`, `displayUsername`, verified badge
   from `idVerified`, rating from `rating.average` + `rating.count`.
2. **Trust row** — `jobPosts.length` and total `shiftCount` as "N jobs posted".
3. **Your history** — only when `myHistory` is non-null *and* `jobsJoined > 0`.
4. **Actions** — Follow (`relationship.isFollowing`), Message (only when
   `allowDirectMessages` **and** not `isBlockedBy`).
5. **Their jobs** — `jobPosts`, tapping through to the job screen.

---

## 4. Things that will bite you

- **`relationship` and `myHistory` are `null` when signed out**, not empty objects.
- **`rating.average` is `null`, not `0`,** for an unrated employer.
- **`title` and `description` are nullable** on `jobPosts`.
- **`myHistory.jobs[].status` is often `null`** — do not assume `"pending"`.
- **`lastShiftAt` is `null`** for a job with no shifts.
- **`deletedAt` non-null** means the account is gone; do not offer to apply or message.
- **`jobPosts` is capped at 20** and shows public jobs only, so it is a highlight reel,
  not a complete history. There is no pagination.
- **All timestamps are ISO 8601 UTC.** Convert for display; do not slice the string.

---

## 5. Related endpoints

| Need | Endpoint |
|---|---|
| Full review list | `GET /users/:userId/reviews` |
| Follow / mute / block | `PUT /users/:userId/relationship` |
| Start a chat | `GET /users/:userId/join-chat` |
| A specific job's detail | `GET /jobs/:jobId` |

`relationship` here is the same data `PUT /users/:userId/relationship` writes, so after
a follow you can update the flag locally instead of refetching.
