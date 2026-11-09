# Worker exits move out of `status` — mobile migration

**Supersedes the earlier version of this document**, which told you to widen the status
enums with `left` / `rejected` / `kicked`. Those values are gone again. If you already
widened your enums nothing crashes — you will simply never receive them. If you built UI
keyed on them, §2 and §3 are what you need.

---

## 1. What changed

Leaving a job or shift, being denied, and being kicked used to be **statuses**. They are
now **three nullable timestamps** on the same row:

| Column | Meaning |
|---|---|
| `left_at` | the worker walked away themselves |
| `denied_at` | the employer turned down their application |
| `kick_at` | the employer removed someone already on |

All three null → the worker is **on** the job/shift. One set → they are **off**, and it
records both when it happened and whose decision it was.

The reason is re-recruitment. An employer who changes their mind can put a worker back,
and the row's `status` survives the exit so there is something to come back to. The
behaviour the product wanted falls out of that: **a worker who was denied or removed and
later re-applies does not generate a new notification to the employer.** They decided
once.

`status` now means only "where they stand while they are on it":

```ts
// job status  — nullable, as before
z.enum(["pending", "joined"]).nullable()

// shift status
z.enum(["pending", "approved", "confirmed"])
```

**Read `status` only after you know there is no exit.** On a row that is off, `status` is
the state they would return to, not where they are.

---

## 2. The one new field: `exit`

`GET /shifts/:shiftId/workers` is the only endpoint that shows workers who are off the
shift, so it is the only one that gained a field.

```ts
// workers[]
{
  id: string
  name: string
  username: string
  image: string
  status: "pending" | "approved" | "confirmed"
  exit: "left" | "denied" | "kicked" | null   // ← new
  request: string | null
  slotId: string | null
  jobStatus: "pending" | "joined" | null
}
```

```ts
const label = w.exit
  ? { left: "Left", denied: "Application denied", kicked: "Removed" }[w.exit]
  : { pending: "Waiting on you", approved: "Approved", confirmed: "Confirmed" }[w.status]
```

`rejected` became **`denied`** — same meaning, the employer turned the application down.
The column is `denied_at` and "denied" reads as a decision about the application rather
than about the person.

**Word the three differently.** `left` is the worker's own decision; `denied` and
`kicked` are the employer's. "You were removed" shown to someone who quit is worse than
saying nothing.

### Tabs, counts and the filter

`counts` has one key per tab plus `total`:

```ts
counts: {
  pending: number, approved: number, confirmed: number,
  left: number, denied: number, kicked: number,   // "rejected" → "denied"
  total: number,
}
```

`?status=` still drives the tabs and accepts all six values —
`?status=pending&status=denied` works, single or repeated. The server splits them:
statuses match only workers still on the shift, exits match only workers who are off it,
so a row is never in two tabs and the six counts add up to `total`.

`counts` still ignores the filter — it is what the tab bar needs, and computing it from
the filtered list would make every tab read as its own total.

---

## 3. `status` is now `null` where the worker has exited

The endpoints that answer "where do I stand with this job/employer" return `status: null`
once the worker is off, exactly as if they had never applied. That is already inside your
existing nullable enum, so no schema change — but the **rendering** changes.

| Endpoint | Field | Was | Now |
|---|---|---|---|
| `GET /jobs/:jobId` | `status` | `"left"` | `null` |
| `GET /users/:userId/employer` | `myHistory.jobs[].status` | `"left"` | `null` |
| `GET /jobs/share/:jobShareId` | `status` | `"left"` | `null` |

For `GET /jobs/:jobId` this is most likely what you already wanted: a worker who left
sees the job fresh, with apply available. The endpoint still resolves rather than 404s, so
deep links and stale list entries keep working.

One consequence on the share link: access to a `staff`-visibility job was granted when
`status === "joined"`. A worker who was removed no longer passes that check, and
`GET /jobs/share/:jobShareId` returns `null` for them.

---

## 4. Lists hide exited workers — now everywhere

Every roster, count and list filters on "no exit recorded". Some of them used to filter on
status, and would have started leaking exited workers the moment status stopped carrying
the exit. What this touches:

- job worker lists, shift rosters, `GET /employer/jobs/:jobId/users`
- shift capacity: `currentWorkerCount` and the internal "is this shift full" check
- "worked shifts" totals on worker and employer profiles
- the worker's own upcoming-shift list, and `GET /shifts/pending-workers`
- `hasPendingWorker` / `hasPending` / `hasRequest` flags on shifts and jobs, and the
  pending badge from `/init` — an application the employer already denied no longer
  counts as pending

`GET /shifts/:shiftId/workers` remains the exception: it shows everyone, tagged with
`exit`.

---

## 5. The logic — when an exit is stamped and when it is cleared

This is the part worth reading before you change any screen. Nothing below is a new
endpoint; it is what the existing ones now do.

### Stamped (worker goes off)

| Action | Endpoint | Result |
|---|---|---|
| Worker leaves a shift before lock time | `DELETE /shifts/:shiftId/apply` | `left_at` on the shift row, `request`/`slotId` cleared |
| Worker leaves a shift after lock time | `DELETE /shifts/:shiftId/apply` | no exit — raises a leave **request** instead, returns `"request"` |
| Employer grants a leave request | `PUT /shifts/:shiftId/workers` `{type:"request", action:"accept"}` | `left_at` — it is still the worker's departure |
| Employer denies an application | `PUT /shifts/:shiftId/workers` `{type:"status", action:"reject"}` | `denied_at` |
| Employer removes someone already on | `PUT /shifts/:shiftId/workers` `{type:"kick"}` | `kick_at` |
| Worker leaves the job | `DELETE /jobs/:jobId/apply` | `left_at` on the job row **and** on every one of their upcoming shifts on that job, in one transaction |

Leaving the job takes the upcoming shifts with it — off the job but still rostered is a
state no screen expects. Past shifts keep their rows and their history.

### Cleared (worker comes back on)

| Action | Endpoint |
|---|---|
| Worker re-applies to a job | `POST /jobs/:jobId/apply` |
| Worker re-applies to a shift | `POST /shifts/:shiftId/apply` |
| Employer accepts them onto a shift | `PUT /shifts/:shiftId/workers` `{type:"status", action:"accept"}` |
| Employer sets a shift status directly | `PATCH /employer/shifts/:shiftId/users/:userId` |
| Employer sets a job status | `PUT /employer/jobs/:jobId/workers/:userId/status`, `PATCH /employer/jobs/:jobId/users/:userId` |

Clearing wipes all three timestamps at once. Setting a job status to `null` is the one
case that does **not** clear — that is un-setting a status, not putting someone on.

### Two rules that change what you show

**Re-application is silent.** No push, no notification row for the employer. Do not build
a "waiting for them to see this" state that assumes one went out. The worker still appears
in the employer's pending tab; they just are not told again.

**A re-applying worker starts over.** Someone who was `approved` on a shift and then
kicked comes back as `pending` (or `confirmed` if the shift needs no approval) — not
straight back to `approved`. The kept `status` is a fallback for the employer-driven
paths, not a promotion the worker keeps.

### What is unchanged

- Apply error codes: `user-not-found`, `id-consent-required`, `missing-required-form`,
  `was-applied` for jobs; `not-applied-job` for shifts.
- The cooldown errors `was-leave` and `leave-job-recently` remain removed — a worker can
  leave and re-apply immediately.
- `was-applied` still fires for someone currently on the job. It no longer fires for
  someone who left, was denied or was kicked; that apply succeeds.
- Accepting a worker onto a shift still joins them to the job in the same transaction.

---

## 6. Checklist

1. Keep (or revert to) the narrow status enums — `["pending","joined"]` nullable and
   `["pending","approved","confirmed"]`.
2. Add `exit: "left" | "denied" | "kicked" | null` to the shift roster worker schema, and
   let it win over `status` when set.
3. Rename the `rejected` tab to `denied` — the count key and the `?status=` value both
   moved.
4. Render `status: null` on job detail as "not applied", with apply available.
5. Drop any "you cannot re-apply" state — that path succeeds now.
6. Do not expect a notification when a previously-denied worker re-applies.
