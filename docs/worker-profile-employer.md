# Worker profile (employer view) — mobile integration

**Endpoint:** `GET /jobs/:jobId/workers/:id/profile`
**Auth:** required. `:id` is the **worker's user id**, `:jobId` the job you are viewing them through.
**Server:** [`get-worker-profile-employer.service.ts`](../src/modules/job/services/get-worker-profile-employer.service.ts)

One call returns everything an employer is allowed to see about one worker: who they
are, whether they are verified, how to pay them, what people think of them, where they
have worked, what they answered on your form, and how they sit against your own groups
and custom fields.

---

## 1. Before you call it

The server enforces three things, in this order. All three are normal outcomes, not
bugs — handle them rather than treating any non-200 as a crash.

| Situation | Status | Body |
|---|---|---|
| The job is not yours | `403` | `{ "error": "not_your_job" }` |
| No such job | `404` | `{ "message": "Job not found" }` |
| The user is not on that job | `404` | `{ "error": "not_a_worker_on_this_job" }` |
| The user id does not exist | `404` | `{ "message": "Worker not found" }` |

The `403` is the one to notice: it means the signed-in account does not own `:jobId`.
It is not a session problem — do **not** trigger a re-login on it.

---

## 2. The response

```jsonc
{
  "worker":      { … },
  "application": { … },
  "bankAccount": { … } | null,
  "reviews":     { "count": 0, "average": null, "items": [] },
  "workHistory": [ … ],
  "postedJobs":  [ … ],
  "form":        [ … ],
  "groups":      [ … ],
  "fields":      [ … ]
}
```

Every array is always present — empty, never `null` — so you can map over them without
guarding. The only nullable top-level key is `bankAccount`.

### `worker` — identity and verification

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | The worker's user id. Use for chat, groups, kick, etc. |
| `name` | `string` | Display name. |
| `username` | `string` | Unique handle, lowercase-ish, system generated. |
| `displayUsername` | `string` | The cased version — **show this one**. |
| `image` | `string` | Always a full URL. Falls back to a default avatar, so it is never null and never needs a placeholder. |
| `isVerified` | `boolean` | Identity verified. Drive your verified badge from this. |
| `birthDate` | `string \| null` | `"YYYY-MM-DD"`, no time. Compute age client-side if you show it. |
| `gender` | `"male" \| "female" \| null` | Often null — do not assume it is set. |
| `language` | `"en" \| "vi"` | The worker's preferred language, not the request's. |
| `allowDirectMessages` | `boolean` | **Gate your "Message" button on this.** False means they have opted out of DMs. |

`credits` and internal flags are deliberately not exposed.

### `application` — how they stand on *this* job

| Field | Type | Notes |
|---|---|---|
| `status` | `"pending" \| "joined" \| null` | `pending` = waiting on your approval. `null` means invited but not yet applied. |
| `consentedToIdVisibility` | `boolean` | Whether they agreed to reveal identity documents for this job. |
| `invitedByUserId` | `string \| null` | Set when they arrived through an invite. |
| `isMuted` | `boolean` | Muted in this job's chat. |

### `bankAccount` — payout details, or `null`

```jsonc
{ "number": "0123456789", "name": "Vietcombank", "shortName": "VCB", "logo": "https://…" }
```

`null` when the worker has not set a default bank account. `name`/`shortName`/`logo`
describe the **bank**, not the account holder. Treat the whole object as sensitive:
do not cache it to disk, and do not put it in logs or analytics.

### `reviews` — what others said about them

```jsonc
{
  "count": 3,
  "average": 4.67,
  "items": [ { "rating": 5, "comment": "…", "reviewer": { "id", "name", "image" } } ]
}
```

- `average` is a **number or `null`** — null when `count` is 0. Do not render `0` stars
  for an unreviewed worker; show "no reviews yet".
- `rating` is a number 1–5 (integers in practice; the column allows decimals).
- `comment` may be `null` — a rating without words.
- `reviewer.image` is a full URL, same as `worker.image`.

### `workHistory` — every job they have joined

Newest first, **across all employers**, not just yours.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Job id. |
| `title` | `string \| null` | Jobs can be untitled — fall back to something neutral. |
| `createdAt` | `string` | ISO 8601 UTC. |
| `status` | `"pending" \| "joined" \| null` | Their status on that job. |
| `employerId` | `string` | Who owns that job. |
| `isThisEmployer` | `boolean` | True when it is one of yours. |
| `shiftsWorked` | `number` | **Confirmed shifts that have already ended** — attendance, not applications. |

`shiftsWorked` is the number to lead with when judging experience: it counts shifts the
worker was confirmed on *and* whose end time has passed. A worker with many joined jobs
but `shiftsWorked: 0` has never actually turned up.

Only `id`, `title` and `createdAt` are safe to show for other employers' jobs — treat
the rest as context for your own ranking, not something to surface verbatim.

### `postedJobs` — jobs they posted themselves

A worker can also be an employer. `[{ id, title, createdAt, visibility }]`, newest
first. `visibility` is `"public" | "staff"`. Empty for most workers; a non-empty list
is a signal they run their own listings.

### `form` — their answers to your application form

```jsonc
[ { "id": "…", "name": "Do you have a motorbike?", "value": "Yes" } ]
```

Scoped to **this job**. `name` is the question as it was at submission time and `value`
is always a string — render them as plain label/value pairs. Empty when the job has no
form or they answered nothing.

### `groups` — your groups, and whether they are in them

```jsonc
[ { "id": "…", "name": "Trusted baristas", "isAutoVerified": false, "isMember": true } ]
```

This lists **all** groups you own, not just the ones they belong to — so you can render
add/remove toggles from this one response without a second call. `isMember` is the
toggle state. `isAutoVerified` means members of that group skip approval on your jobs,
so it is worth showing as a hint next to the name.

### `fields` — your custom fields on this job

```jsonc
[ { "id": "…", "name": "T-shirt size", "value": "L" },
  { "id": "…", "name": "Bike plate",   "value": null } ]
```

Every field defined on the job is returned, **including ones with no value yet**
(`value: null`). Render the blanks — they are the prompt for the employer to fill them
in, not rows to hide.

---

## 3. Suggested screen layout

The response is already grouped the way a profile screen tends to be built:

1. **Header** — `worker.image`, `worker.name`, `worker.displayUsername`, verified badge
   from `worker.isVerified`, rating from `reviews.average` + `reviews.count`.
2. **This job** — `application.status` as the primary action area (approve/reject when
   `pending`), plus `fields` as an editable list.
3. **Experience** — `shiftsWorked` totalled across `workHistory`, then the list itself.
4. **Reviews** — `reviews.items`.
5. **Payout** — `bankAccount`, behind a tap-to-reveal.
6. **Groups** — `groups` as toggles.
7. **Their own listings** — `postedJobs`, only when non-empty.

---

## 4. Things that will bite you

- **`title` is nullable** on both `workHistory` and `postedJobs`. Jobs can be created
  without one.
- **`application.status` can be `null`** for an invited-but-not-applied worker. It is
  not the same as `pending`.
- **`reviews.average` is `null`, not `0`,** when there are no reviews.
- **`fields[].value` is `null`** for unanswered fields, and that is the common case.
- **`workHistory` spans other employers.** Do not present another employer's job title
  as if it were yours; `isThisEmployer` tells you which is which.
- **All timestamps are ISO 8601 in UTC.** Convert for display; do not slice the string.
- **One call, several joins.** It is not a hot-path endpoint — fetch it when the profile
  screen opens, not in a list.

## 5. Open question for the backend

`bankAccount` is currently returned regardless of `application.consentedToIdVisibility`.
If your product rule is that payout details require that consent, say so and the server
will gate it — the field is already in the response for you to check against.
