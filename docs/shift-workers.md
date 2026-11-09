# Shift roster (employer view) — mobile integration

**Endpoint:** `GET /shifts/:shiftId/workers`
**Auth:** required. Only the employer who owns the job behind the shift may read it.
**Server:** [`shift_user.service.ts`](../src/modules/shift_user/shift_user.service.ts) → `getShiftWorkerList`

Everyone on one shift, in one call, with an optional status filter and a full set of
per-status counts for a tab bar.

This is the roster for a **single shift**. For the cross-job "who is waiting on me"
inbox, use `GET /shifts/pending-workers` instead.

---

## 1. Request

| Query param | Type | Default | Notes |
|---|---|---|---|
| `status` | `"pending" \| "approved" \| "confirmed" \| "rejected"` | all | Repeatable. Omit for the whole roster. |
| `limit` | `int` 1–500 | `200` | Caps returned workers. Does **not** affect `counts`. |

```http
GET /shifts/abc-123/workers                              # everyone
GET /shifts/abc-123/workers?status=pending               # one status
GET /shifts/abc-123/workers?status=pending&status=approved   # several
Authorization: Bearer <token>
```

Repeat the key to filter on several statuses — do **not** send `?status=pending,approved`,
a comma string is not a valid enum value and fails validation with `400`.

---

## 2. The response

```jsonc
{
  "shiftId": "abc-123",
  "jobId": "9c1f…",
  "workers": [
    {
      "id": "u_123",
      "name": "Trần Minh",
      "username": "tranminh",
      "image": "https://cdn…/users/u_123/profile",
      "status": "pending",
      "request": null,
      "slotId": null,
      "jobStatus": "joined"
    }
  ],
  "counts": {
    "pending": 2,
    "approved": 5,
    "confirmed": 1,
    "rejected": 0,
    "total": 8
  }
}
```

`workers` is always an array — empty, never `null`. Every key in `counts` is always
present as a number, including the statuses with nobody in them, so you can bind tab
badges directly without `?? 0`.

### `workers[]`

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | The worker's user id. This is the `:id` for the profile call, and what you put in `workerIds` when acting on them. |
| `name` | `string` | Always present. Use as the primary label. |
| `username` | `string` | Lowercase handle. `displayUsername` is not in this payload. |
| `image` | `string` | Always a full URL, with a default avatar fallback — never null, never needs prefixing. |
| `status` | `"pending" \| "approved" \| "confirmed" \| "rejected"` | Their state **on this shift**. |
| `request` | `"leave" \| "swap" \| null` | Non-null means they have an open request against this shift. Surface it — it needs a decision, and it is independent of `status`. |
| `slotId` | `string \| null` | Which slot they are assigned to, when the shift uses slots. Null is normal. |
| `jobStatus` | `"pending" \| "joined" \| null` | Their state on the **parent job**, which is a different thing from `status`. See §4. |

### `counts`

Counts **every** worker on the shift, ignoring both `status` and `limit`. That is the
point: with `?status=pending` you still get the numbers for all four tabs.

`total` is the sum across all statuses. Compare it against `workers.length` on an
unfiltered call to detect truncation by `limit`.

---

## 3. Ordering

Fixed and stable: **pending → approved → confirmed → rejected**, then alphabetically by
name inside each group. Pending is first because those are the ones waiting on the
employer.

The ranking happens in SQL, before `limit` — so if a shift has more workers than your
`limit`, the pending ones are the ones you keep. Sorting client-side is unnecessary and
would only reorder the page you were given.

---

## 4. `status` vs `jobStatus` — do not conflate

Two independent approvals, and mixing them up shows the wrong state on the row.

| | `status` | `jobStatus` |
|---|---|---|
| Question | Are they on **this shift**? | Are they on the **job** at all? |
| Values | `pending`, `approved`, `confirmed`, `rejected` | `pending`, `joined`, `null` |
| Changed by | `PUT /shifts/:shiftId/workers` | the job-level approve/reject flows |

`confirmed` outranks `approved`: approved is the employer accepting them, confirmed is
the worker then confirming they will turn up. A shift full of `approved` workers who
have not confirmed is not a staffed shift, and it is worth showing that difference.

**`jobStatus` can be `null`.** It means there is no `job_user` row for that worker on
this job — a data inconsistency rather than a normal state, since joining the job
precedes joining a shift. The endpoint deliberately still returns the worker instead of
hiding them, so treat null as "unknown" and render the row rather than crashing on it.

---

## 5. Acting on a row

Read-only endpoint. Actions go through the sibling route, which takes the `id`s from
`workers[]`:

```jsonc
// PUT /shifts/:shiftId/workers
{ "type": "status",  "action": "accept", "workerIds": ["u_123"] }  // approve/reject
{ "type": "request", "action": "accept", "workerIds": ["u_123"] }  // resolve leave/swap
{ "type": "kick",    "workerIds": ["u_123"] }
```

`workerIds` accepts a single string or an array. After a successful `PUT`, re-fetch this
endpoint — `counts` moves as a result and cannot be derived client-side reliably.

For the full dossier on one worker, use
`GET /jobs/:jobId/workers/:id/profile` — `jobId` is in this response's root, so you
already have both ids. See [worker-profile-employer.md](./worker-profile-employer.md).

---

## 6. Empty and error states

| Situation | Status | Body |
|---|---|---|
| Nobody on the shift | `200` | `{ …, "workers": [], "counts": { …all 0, "total": 0 } }` |
| Filter matches nobody | `200` | `workers: []`, but `counts` still non-zero |
| Shift belongs to another employer | `403` | `{ "error": "not_your_shift" }` |
| No such shift | `404` | `{ "message": "Shift not found" }` |
| Bad `status` value or out-of-range `limit` | `400` | validation error |
| Not signed in | `401` | auth error |

The `403` is not a session problem — do **not** trigger a re-login on it. It means the
signed-in account does not own the job behind that shift.

Note the second row: an empty `workers` with a non-zero `counts.pending` means your
filter excluded everyone, not that the shift is empty. Drive empty-state copy off
`counts.total`, not off `workers.length`.

---

## 7. Notes

- **Ownership is enforced server-side** via the shift's job owner, so the payload can
  only ever be your own shift. Nothing to filter client-side.
- **No pagination cursor.** `limit` is the only control; there is no way to fetch page
  two. At 500 this covers any realistic shift.
- **No timestamps.** `shift_user` stores no applied-at or decided-at, so there is no
  "applied 2h ago" and no sort by recency without a schema change.
