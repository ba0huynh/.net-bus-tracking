# ID verification: `idVerified` → `idVerificationStatus`

**Breaking.** The boolean `idVerified` is gone. In its place, every user carries
`idVerificationStatus` with one of three values.

```jsonc
// before
{ "idVerified": false }

// now
{ "idVerificationStatus": "pending" }
```

A boolean could not tell "has never tried" from "documents are with a reviewer" — the two
need different screens, and only one of them should offer an upload button.

---

## 1. The three values

| Value | Means | What the app should show |
|---|---|---|
| `unverified` | Never submitted, **or** submitted and turned down | The verification prompt, with the submit form |
| `pending` | Documents submitted, waiting on a reviewer | "Đang chờ duyệt" — no submit button, nothing to do |
| `verified` | Approved | The verified badge |

`unverified` is the default for a new account and never null.

**A rejection returns them to `unverified`, not to a fourth value.** From the app's point
of view "never tried" and "was turned down" are the same state: submit again. The user
learns they were rejected from the notification (`Tài khoản của bạn đã bị từ chối xác
minh`), not from the status — so if you want to say "your last attempt was rejected",
drive that off the notification, not off this field.

---

## 2. Where it appears

Everywhere `idVerified` did. The field is renamed in place; nothing else in these payloads
moved.

| Endpoint | Path in the response |
|---|---|
| `GET /users/me` (and the user object generally) | `idVerificationStatus` |
| `GET /users/:userId/employer` | `employer.idVerificationStatus` |
| `GET /jobs/:jobId` | `employer.idVerificationStatus` |
| `POST /jobs/search` | `employer.idVerificationStatus` |
| `GET /verification/verify/:id` | `idVerificationStatus` |
| admin user endpoints | `idVerificationStatus` |

**One endpoint keeps a boolean as well.**
`GET /jobs/:jobId/workers/:userId/profile` returns both:

```jsonc
"worker": {
  "idVerificationStatus": "verified",
  "isVerified": true          // === (idVerificationStatus === "verified")
}
```

`isVerified` was already the field name there, so it stays for the employer-facing badge.
It is derived, never independent — do not treat a `false` as meaning `unverified`
specifically, since `pending` gives `false` too.

---

## 3. Migrating

```ts
// old
if (user.idVerified) showBadge()

// new
if (user.idVerificationStatus === "verified") showBadge()
```

Mechanical translation of the old boolean:

| Old | New |
|---|---|
| `idVerified === true` | `idVerificationStatus === "verified"` |
| `idVerified === false` | `idVerificationStatus !== "verified"` |

That second one is correct but usually not what you want on a verification screen — it
lumps `pending` in with `unverified` and shows a submit form to someone who is already
waiting. Switch on all three there.

Parse it as an open enum: treat an unrecognised value as `unverified` rather than
crashing, so a future status cannot break an old build.

---

## 4. What the existing data became

The migration maps the old boolean directly:

- `idVerified: true` → `verified`
- `idVerified: false` → `unverified`

**Nobody is backfilled as `pending`.** The old schema had nowhere to record that documents
had been submitted and were waiting, so a user mid-review reads as `unverified` today.
They move to `pending` the next time they submit. If you show "you already submitted,
we're reviewing it", expect it to be absent for that group until they resubmit.

---

## 5. When the status changes

| Event | Becomes | Notified? |
|---|---|---|
| `POST /verification/submitted` succeeds | `pending` | no |
| An admin approves | `verified` | yes — `Tài khoản của bạn đã được xác minh` |
| An admin rejects | `unverified` | yes — `Tài khoản của bạn đã bị từ chối xác minh` |

**Confirming the upload sets `pending` immediately** — that is new. Previously nothing
changed until a reviewer acted, so the app had no way to tell a submission had landed and
kept offering the form. It is `POST /verification/submitted` that does this, **not**
`/submit`: the latter only hands out upload permits, and asking for one and walking away is
not a submission. See [verification.md](./verification.md).

An already-`verified` user who submits again stays `verified`; an upload cannot knock them
back.

There is no push when the status becomes `pending` — the user just did it themselves. The
other two arrive as notifications and land in the notification list, so a user who misses
the push still sees the outcome; see [notifications.md](./notifications.md).

---

## 6. Checklist

1. Rename `idVerified` → `idVerificationStatus` in your user model, and change its type
   from boolean to the three-value union.
2. Replace every truthiness check with `=== "verified"`.
3. On the verification screen, branch on all three — `pending` shows a waiting state with
   no submit button.
4. Refetch the user after `POST /verification/submitted` — **not** `/submit` — to pick up
   `pending`. See [verification.md](./verification.md) for why there are two
   calls.
5. Keep using `isVerified` on the employer-facing worker profile; it still exists there.
6. Default an unknown value to `unverified`.
