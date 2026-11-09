# Identity verification — complete reference

Everything the mobile app, the public website and the admin site need to implement ID
verification. One document, three audiences — read your section, skim the others so you
know where your part sits.

**Replaces** the earlier `verification-submit.md`, `verification-web.md` and
`admin-identity.md`.

---

## 0. The whole picture

```
MOBILE                          BACKEND                      ADMIN WEB
──────                          ───────                      ─────────
capture front/back/video
POST /verification/submit  ──►  3 presigned upload URLs
PUT × 3 ─────────────────────►  Cloudflare R2
POST /verification/submitted ►  files checked, status=pending
                                Slack ping ───────────────►  reviewer opens the link
                                                             GET  /admin/users/:id
                                                             POST /admin/users/:id/identity
                                                                  (type the CCCD)
                                                             ◄── status, other accounts
                                                             POST   …/verify  (approve)
                                                             DELETE …/verify  (reject)
                                push notification ◄──────────
status = verified

                     PUBLIC WEBSITE
                     ──────────────
POST /verification/code ──────► short code
show code ────────────────────────────────► GET /verification/verify/:code
                                            name + photo + status
```

A user's state is one of three values, on every user object as
`idVerificationStatus`:

| Value | Means |
|---|---|
| `unverified` | Never submitted, **or** submitted and rejected |
| `pending` | Submitted, waiting on a reviewer |
| `verified` | Approved |

Default is `unverified`, never null. Treat an unrecognised value as `unverified`.

---

# PART 1 — Mobile

## 1.1 Submitting documents

Three calls, in order. **All three are required.**

### Step 1 — `POST /verification/submit`

Ask for permission to upload. Send the **MIME type** of each file, not the file.

```jsonc
POST /verification/submit          // requires auth
{ "front": "image/jpeg", "back": "image/jpeg", "video": "video/mp4" }

→ 200
{ "frontUrl": "https://….r2.cloudflarestorage.com/…?X-Amz-…",
  "backUrl":  "https://…",
  "videoUrl": "https://…" }
```

Allowed: `image/jpeg`, `image/png`, `image/webp`, `video/mp4`. Anything else is
`400 Invalid file type`. URLs are valid **one hour**, one `PUT` each.

**Nothing is recorded by this call** — no status change, no notification. A user who opens
the screen and backs out has not submitted anything.

### Step 2 — `PUT` the bytes

```ts
await fetch(frontUrl, {
  method: "PUT",
  headers: { "Content-Type": "image/jpeg" },   // must match step 1 exactly
  body: frontBlob,
})
```

- **`Content-Type` must match** what you declared. The URL is signed against it —
  `image/jpeg` signed and `image/jpg` sent is rejected by storage, not by us.
- **No `Authorization` header.** The signature in the URL is the auth; an extra header can
  invalidate it.
- These go straight to R2, not through the API — progress and retries are yours.
- All three must succeed. There is no partial submission. Re-uploading overwrites.

### Step 3 — `POST /verification/submitted`

```jsonc
POST /verification/submitted       // requires auth
{ "challenges": ["quay trái", "nháy mắt", "mỉm cười"] }

→ 200 { "idVerificationStatus": "pending" }
```

This is the call that makes it real: sets `pending`, records the submission for the review
screen, and pings the reviewers on Slack with the user's details, the challenges, a link to
the review page and 24-hour links to the files.

**`challenges`** — the liveness prompts your app showed, in the order shown. Optional, max
10, 100 chars each; send `[]` or omit if your capture flow has no prompts. They let the
reviewer check the video does what it was asked. Passed through verbatim, never parsed —
send the text the user actually saw.

**`400 files-missing`**

```jsonc
{ "error": "files-missing", "message": "Chưa tải lên đủ ảnh và video, vui lòng thử lại" }
```

The server checks storage before accepting — you cannot mark a submission complete that is
not. You get this when a `PUT` failed silently, is still in flight, or step 3 fired early.

**Retry the uploads and step 3; do not send the user back to re-capture.** The files are
usually fine and one upload failed. Step 3 is idempotent and safe to retry.

### After submitting

- Render `pending` from the response, or refetch the user. Stop offering the form.
- **No push confirms the submission** — the user just did it. Approval and rejection *do*
  arrive as notifications and land in the notification list.
- An already-`verified` user who submits again stays `verified`.
- Re-submitting after a rejection is allowed and re-queues them.

### Failure map

| Where | Symptom | Do |
|---|---|---|
| Step 1 | `400 Invalid file type` | Client bug — fix the MIME, do not show the user |
| Step 2 | non-2xx from R2 | Retry that file. After an hour the URL is dead — restart at step 1 |
| Step 3 | `400 files-missing` | Retry uploads, then step 3 |
| any | `401` | Refresh session and retry; uploads survive |

Nothing is recorded until step 3, so an abandoned attempt leaves no trace.

## 1.2 Showing your verification to someone

```jsonc
POST /verification/code            // requires auth, no body
→ 200 { "code": "K7M2QRXT4B", "expiresInMinutes": 5 }
```

Render it large, as text and/or a QR. The person checking types or scans it into the public
website (Part 2). **Five minutes** — show a countdown, and let them mint a fresh one freely;
there is no limit.

## 1.3 Rendering status elsewhere

Wherever a user object appears — your own profile, an employer's profile, a job's employer:

```ts
if (user.idVerificationStatus === "verified") showBadge()
```

Do not reduce it to a boolean on the verification screen itself: `pending` and `unverified`
need different screens, and that is the whole reason this is not a boolean any more.

---

# PART 2 — Public website

One endpoint, one screen: someone is standing in front of a person holding a code, and
wants to confirm who they are.

## 2.1 `GET /verification/verify/:code`

```jsonc
GET /verification/verify/K7M2QRXT4B      // no auth
→ 200
{ "id": "d8b48f95-…",
  "name": "HTBao",
  "image": "https://…",
  "idVerificationStatus": "verified" }
```

**No sign-in required** — the code *is* the credential. That is the point: an employer at a
venue should not need an account. Do not put this page behind auth.

`image` is a complete URL, ready to render; do not prefix it. It can be `null` — show
initials.

### What to render

**`idVerificationStatus` is the answer the page exists to give.** Do not reduce it to a
tick.

| Status | Render |
|---|---|
| `verified` | Green — "Đã xác minh danh tính" |
| `pending` | Neutral — "Đang chờ xác minh". **Not** a pass |
| `unverified` | Grey — "Chưa xác minh" |

Only `verified` is an assurance. Make the three visually distinct; a viewer skimming must
never mistake `pending` for a pass.

Show name and photo large — the viewer compares them with the person in front of them.
**This is a human check**: the API says who the code belongs to, the person decides whether
that matches.

### Errors

```jsonc
→ 404 { "error": "invalid-code",    "message": "Mã không đúng hoặc đã hết hạn" }
→ 404 { "error": "user-not-found",  "message": "Không tìm thấy người dùng" }
```

`invalid-code` covers wrong, expired and never-existed alike — deliberately, so guessing
reveals nothing. **Expect it routinely**: codes last five minutes. Show the message with a
"try again" that clears the input; it is not a system failure.

`message` is localised — render it rather than writing your own. Send `x-locale: en` or
`accept-language` for English; Vietnamese is the default.

### Codes are short-lived — consequences

- **Do not cache the result**, and do not put the code in a bookmarkable URL. If you route
  as `/verify/:code`, expect most revisits to 404.
- **Do not poll.** One lookup per code entered.
- To keep the result on screen, hold it in component state — re-requesting later fails even
  though the answer was valid when you got it.
- A code **can** be resolved more than once inside its five minutes, so a refresh during
  the check works.

### The page

Code input plus, optionally, a QR scanner writing into the same field.

1. Input accepts 10 characters. The alphabet excludes `I`, `L`, `O`, `0`, `1` — uppercase
   the input and map those look-alikes before sending; people confuse them when reading
   aloud.
2. `GET /verification/verify/{code}`.
3. On 200 show the card. On 404 show `message`, clear and focus the input.
4. Offer "check another".

No session, no storage, no cookies.

### Deliberately not returned

Only `id`, `name`, `image`, `idVerificationStatus`. No email, phone, date of birth, ID
number, or documents — and no parameter widens it. If your page needs more, that is a
backend conversation: do not join this against other endpoints, or anyone with a
five-minute code would reach that data unauthenticated.

---

# PART 3 — Admin website

## 3.1 The review flow

```
GET    /admin/users/{userId}            documents to look at
POST   /admin/users/{userId}/identity   type the CCCD → status + other accounts
   ↓ decide
POST   /admin/users/{userId}/verify     approve
DELETE /admin/users/{userId}/verify     reject
```

All admin endpoints require a session belonging to an allow-listed admin user id.

**Call `/identity` before approving.** The approve endpoint's ban path fails the request
with no useful body; `/identity` gives you `isBanned`, the reason, and the list of other
accounts on that identity.

## 3.2 `GET /admin/users/:userId`

```jsonc
→ 200
{
  "user": { "id": "…", "name": "…", "username": "…",
            "idVerificationStatus": "pending", … },
  "document": {
    "frontImageUrl": "https://…",
    "backImageUrl":  "https://…",
    "videoVerificationUrl": "https://…"
  }
}
```

`document` is `null` when nothing was submitted. `GET /admin/users/:userId/verify` returns
the same files as short-lived presigned URLs plus the `-temp` variants, if you need fresh
ones.

## 3.3 `POST /admin/users/:userId/identity`

Enter the number from the card. **This approves nothing** — it records who the account
belongs to and tells you what that means.

```jsonc
POST /admin/users/{userId}/identity
{ "number": "079 123 456 789" }

→ 200
{
  "identity": { "id": "a83b…", "number": "079123456789",
                "status": "banned", "note": "Repeated no-shows, banned 2026-03-11" },
  "isBanned": true,
  "accounts": [
    { "id": "u1", "name": "Nguyễn A", "username": "nguyena",
      "idVerificationStatus": "verified", "deletedAt": null },
    { "id": "u2", "name": "Nguyen A", "username": "nguyena2",
      "idVerificationStatus": "pending", "deletedAt": null }
  ]
}
```

Spaces and dots are stripped — send what the reviewer typed, do not normalise yourself.

**`isBanned: true` → do not approve.** Show it as a blocking warning with `identity.note`
and the account list, not a footnote.

**`accounts` with more than one entry deserves a look**, banned or not. The current account
is in the list. `deletedAt` non-null means a closed account — banned + deleted + a fresh
one is exactly the pattern this exists to surface.

```jsonc
→ 400 { "error": "invalid-identity-number",
        "message": "CCCD phải có 12 số (hoặc 9 số với CMND cũ)" }
```

12 digits (CCCD) or 9 (old CMND). A typo of another length is rejected rather than quietly
creating a second identity for someone who already has one.

Calling it twice with the same number is safe — the identity is found, not duplicated.

## 3.4 `POST /admin/users/:userId/verify` — approve

```jsonc
{ "idNumber": "079123456789" }
→ 200 "Verification successful"
```

In order: validates the number (**400** on a bad one — this is new), runs the ban check
across email and CCCD together and **throws if either is banned**, links the account to the
identity, renames the files from `-temp` to permanent, sets `verified`, notifies the user.

## 3.5 `DELETE /admin/users/:userId/verify` — reject

```
→ 200 "Verification denied"
```

Sets the user back to `unverified` and notifies them. **Does not** touch the identity
record — the link stays, so you keep knowing which accounts presented which card.

There is no separate `rejected` status: from the user's side "never tried" and "was turned
down" both mean *submit again*. The notification is what tells them what happened.

## 3.6 Why the CCCD is stored

An account is disposable; a CCCD is not. Tying every account to the number on the card it
submitted is what stops a ban being walked away from. `email_records` also hangs off the
identity, so banning either an email or a CCCD taints the other.

Two things to set expectations by:

- **`accounts` will look sparse at first.** Nothing linked accounts to identities before
  this change, so history is absent — it fills in as accounts are reviewed from now on.
- **There is no "ban this identity and all its accounts" endpoint yet.** Statuses are set
  during a check or directly in the database. Ask if you want the button; the link this
  now maintains is what it would be built on.

---

## Appendix — every endpoint

| Method | Path | Auth | Caller |
|---|---|---|---|
| `POST` | `/verification/submit` | user | mobile |
| `POST` | `/verification/submitted` | user | mobile |
| `POST` | `/verification/code` | user | mobile |
| `GET` | `/verification/verify/:code` | **none** | public website |
| `GET` | `/admin/users/:userId` | admin | admin web |
| `GET` | `/admin/users/:userId/verify` | admin | admin web |
| `POST` | `/admin/users/:userId/identity` | admin | admin web |
| `POST` | `/admin/users/:userId/verify` | admin | admin web |
| `DELETE` | `/admin/users/:userId/verify` | admin | admin web |

### Error codes

| Code | Status | Endpoint |
|---|---|---|
| `files-missing` | 400 | `POST /verification/submitted` |
| `invalid-code` | 404 | `GET /verification/verify/:code` |
| `user-not-found` | 404 | `GET /verification/verify/:code` |
| `invalid-identity-number` | 400 | `POST /admin/users/:id/identity`, `…/verify` |

All carry `{ error, message }`, `message` already localised. See
[auth-errors.md](./auth-errors.md) for the shared convention, and
[notifications.md](./notifications.md) for where the approval and rejection notices land.
