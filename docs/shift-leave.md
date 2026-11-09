# Leaving a shift — mobile

| | |
|---|---|
| `DELETE /shifts/:shiftId/apply` | the worker leaves the shift |
| `DELETE /shifts/:shiftId/request` | withdraws a leave request raised under the old rule |

Both require auth and act on the signed-in worker. There is no body on either.

---

## 1. The rule

**Leaving is always immediate.** There is no asking the employer first. A worker who asks
to leave and is refused does not turn up anyway, so a request only delayed the employer
finding out.

What the lock time decides is whether leaving **leaves a trace**:

```
worker taps "Rời ca làm việc"
        │
        ├─ status is "pending"        ──► free   (never held a place)
        ├─ now < shift.lockTime       ──► free
        └─ otherwise                  ──► late   (after the lock, or no lock time at all)
```

| | Free | Late |
|---|---|---|
| The worker's row | removed, as if they never applied | kept, with `left_at` stamped |
| Employer notified (push) | no | yes — `Nhân sự rời ca làm` |
| Employer's roster (socket) | updates | updates |
| Shows in the employer's hidden list | no | yes, as `left` |
| Re-applying later | a fresh application | recognised as a re-application: silent |

**A shift with `lockTime: null` is always late.** There is no "free until" moment, so
nothing can be before it. Do not read a null lock time as "leaving is free".

A free leave by a worker who had also hidden the shift keeps the hide: the row stays, with
no status, which is the same thing as a shift hidden and never applied to.

### Tell the worker before they confirm

`GET /shifts` returns `status` and `lockTime`, so the confirmation can say what will
happen and when the shift locks:

| Case | Wording |
|---|---|
| pending | not taken on yet, withdrawing costs nothing |
| before the lock | locks at `HH:mm DD/MM`; free until then, recorded and announced after |
| after the lock | locked since `HH:mm DD/MM`; leaves at once, recorded, employer told |
| no lock time | no lock time, so always recorded; leaves at once, employer told |

**A prediction, not a promise** — the lock time can pass between the render and the tap,
and the server decides.

---

## 2. `DELETE /shifts/:shiftId/apply`

```
DELETE /shifts/34920c20-…/apply
→ 200  "delete"      ← JSON string, with quotes
→ 404                ← you were never on this shift
```

**The body is a JSON-encoded string**, not an object; there is no `{ data }` wrapper.
`"delete"` is the only answer now. It is kept as that string because app versions from
before this rule branch on it, and it is the one that takes the shift off their list —
those versions still label the button "Gửi đơn xin nghỉ" after the lock, but the worker
leaves at once.

| Response | Meaning | What to do |
|---|---|---|
| `"delete"` | Off the shift, done | Remove it from the worker's shift list |
| `404` | No `shift_user` row — never applied, or already gone | Refetch; your list is stale |

**Idempotent.** Calling it again on a shift already left returns `"delete"` without
re-notifying the employer. Safe to retry on a network failure.

The shift **disappears** from `GET /shifts`: that list only returns shifts the worker
holds a place on. Their slot assignment and any old leave/swap request are cleared with it.

---

## 3. `DELETE /shifts/:shiftId/request`

Nothing raises a leave request any more, but rows from before the rule changed can still
carry one, and the shift card still offers "Huỷ đơn xin nghỉ" for them.

```
DELETE /shifts/34920c20-…/request
→ 200  delete        ← plain text, NOT JSON
```

It **always returns 200**, even if there was no request. Only offer it when
`request === true`, and refetch `GET /shifts` afterwards rather than trusting the response.

On the employer's side an old request is still answered with
`PUT /shifts/:shiftId/workers` `{ "type": "request", "action": "accept" | "reject" }`:
accepting takes the worker off as their own departure, refusing clears the request.

---

## 4. Reading the state back

```ts
type WorkerShift = {
  id: string
  jobId: string
  title: string | null          // the job's title
  startTime: string
  endTime: string
  lockTime: string | null       // ← free until this moment; null means never free
  paymentAmount: number | null
  status: "pending" | "approved" | "confirmed"
  request: boolean              // ← only ever true on a row from before this rule
  slotTitle: string | null
}
```

Only **upcoming** shifts are returned (`startTime > now`) and only ones the worker holds a
place on. Optional `?status=` narrows by status.

---

## 5. Live updates

| Event | When |
|---|---|
| `shift_worker_leave` | a worker left — free or late |
| `shift_worker_request_delete` | a worker withdrew an old request |

Payloads are `{ shiftId, userId }`. These are for the employer's roster view; a worker
acting on their own shift already knows the outcome from the HTTP response.

---

## 6. Checklist

1. One button, "Rời ca làm việc" — no "Gửi đơn xin nghỉ".
2. The confirmation says which case applies and names the lock time when there is one.
3. `DELETE …/apply` returns the JSON **string** `"delete"`; remove the shift from the list.
4. Handle 404 on leave as "stale list, refetch", not as an error to show.
5. `null` `lockTime` means leaving is always recorded, not that it is free.
