# Job detail: exited shifts are visible now — mobile

**Breaking-ish.** `GET /jobs/:jobId` used to silently drop shifts the viewer had left or
been removed from. It now returns them, tagged with why.

If you render the shift list as-is, a worker who left three shifts will suddenly see them
back and think they are still on them. **You have to render the exit state.**

---

## 1. What changed

The job detail's `shifts[]` was filtered to "shifts you have not exited". On a real account
in our database that meant:

```
upcoming shifts on the job : 12
what the worker was shown  :  9      ← three silently missing
```

The worker had left three shifts. From their side the shifts simply were not there — no
explanation, no way to re-apply, and the shift count on the job disagreed with what the
employer saw.

Now all 12 come back, and the three carry `exit: "left"`.

---

## 2. New fields

### On each shift in `shifts[]`

```jsonc
{
  "id": "4cecacb8-…",
  "startTime": "2026-09-06T11:00:00.000Z",
  "endTime": "2026-09-06T15:00:00.000Z",
  "paymentAmount": 300000,
  "numberOfWorkers": 3,
  "currentWorkerCount": 2,
  "approvalRequired": true,
  "status": "pending",
  "request": null,

  "exit": "kicked",                              // ← new
  "exitAt": "2026-09-06T12:53:14.237Z",          // ← new
  "leftAt": null,                                // ← new
  "deniedAt": null,                              // ← new
  "kickAt": "2026-09-06T12:53:14.237Z"           // ← new
}
```

### On the job itself

```jsonc
{
  "id": "1d5f…",
  "title": "Phục vụ quán cà phê",
  "status": null,                                 // unchanged meaning
  "exit": "left",                                 // ← new
  "exitAt": "2026-09-06T10:24:39.535Z",           // ← new
  "leftAt": "2026-09-06T10:24:39.535Z",           // ← new
  "deniedAt": null,                               // ← new
  "kickAt": null                                  // ← new
}
```

```ts
type Exit = "left" | "denied" | "kicked" | null
```

**`exit` and `exitAt` are what you render.** At most one of the three timestamps is ever
set, so `exit` already says which and `exitAt` is its value. The raw columns are there if
you want a specific one.

`null` on all five means they are on it — or were never on it. That distinction comes from
`status`, not from these.

---

## 3. `status` did not change

The job's `status` is still `null` once the worker is off it. It was always the state they
would *return* to, not where they are, so it is nulled on the way out.

The pair reads like this:

| `status` | `exit` | Means |
|---|---|---|
| `null` | `null` | Never applied |
| `pending` / `joined` | `null` | On the job |
| `null` | `left` | They left |
| `null` | `denied` | The employer turned their application down |
| `null` | `kicked` | The employer removed them |

**A `null` status no longer means "not applied".** That is the change most likely to break
an existing screen: an apply button gated on `status === null` will now show for someone
who was kicked. Gate on `status === null && exit === null`.

On a **shift**, `status` is *not* nulled — it keeps `pending`/`approved`/`confirmed`,
because that is what they would come back as. Read `exit` first and only fall back to
`status` when it is null.

---

## 4. What to render

| `exit` | Copy | Action |
|---|---|---|
| `null` | normal shift row | Apply / confirm as today |
| `left` | "Bạn đã rời ca này" | Offer to apply again |
| `denied` | "Đơn đăng ký chưa được duyệt" | Offer to apply again |
| `kicked` | "Bạn đã được cho ra khỏi ca" | Offer to apply again — see below |

All three can re-apply; the API clears the exit on a fresh application. Whether you *offer*
that for `kicked` is a product call — the employer removed them deliberately, and an
"apply again" button next to that may read badly. Ask before assuming.

**Grey the row rather than hiding it.** The point of the change is that the worker can see
what happened; putting it back behind a filter loses that.

**Sort them last** if the list is long. They are still ordered by `startTime` from the
server, so re-sort client-side if you want active shifts first.

---

## 5. Where this does *not* apply

Only job detail changed. These still hide exited rows, deliberately:

| Endpoint | Behaviour |
|---|---|
| `POST /jobs/search` | Jobs and shifts the worker exited are **filtered out** — search is for finding new work, not revisiting a removal |
| `GET /shifts` (their own shift list) | Only shifts they are still on |
| Employer roster and count endpoints | Unchanged; `currentWorkerCount` still excludes exited workers |

So a worker who was kicked from every shift of a job will not see that job in search, but
**will** see the full picture if they open it by deep link or from a chat. That asymmetry
is intended: search is a discovery surface, detail is a "what happened" surface.

If you want search to surface them too, that is a separate backend change — say so.

---

## 6. `currentWorkerCount` is unaffected

It still counts only workers who are actually on the shift (`approved`/`confirmed`, no
exit). A shift showing `currentWorkerCount: 2` of `numberOfWorkers: 3` with your own
`exit: "left"` is correct and consistent — you are not one of the two.

---

## 7. Checklist

1. Add `exit`, `exitAt`, `leftAt`, `deniedAt`, `kickAt` to your job-detail shift model and
   to the job model.
2. **Render exited shifts**, greyed, with the reason — do not filter them back out.
3. Change any `status === null` → "not applied" check to `status === null && exit === null`.
4. On a shift row, read `exit` before `status`.
5. Decide the product answer for re-applying after `kicked`.
6. Expect job detail to return **more** shifts than before for affected workers, and the
   count to match what the employer sees.
