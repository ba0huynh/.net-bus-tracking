# Hidden workers — mobile

**`?hidden=true` on the two pending-worker endpoints you already call.** No new endpoint.

| | |
|---|---|
| `GET /shifts/pending-workers` | shift applicants |
| `GET /jobs/pending-workers` | job applicants |

Without the flag, both behave exactly as they do today. With it, they return the opposite
set: workers who **dropped out** of the pending list because they left, were denied, or
were removed.

---

## 1. Why the flag exists

A worker who is denied keeps `status: "pending"` on their row. The status is deliberately
left alone so the employer can recruit them back later without the app forgetting what they
were.

That means "pending" alone no longer identifies who is waiting. The default list filters to
rows with **no exit recorded**; anyone with one silently vanishes from it. `?hidden=true`
is where they go.

The two together cover every worker exactly once — nobody is in both, nobody in neither.

---

## 2. `GET /shifts/pending-workers`

```
GET /shifts/pending-workers                                  the pending list, unchanged
GET /shifts/pending-workers?hidden=true                      every hidden worker
GET /shifts/pending-workers?hidden=true&jobId=1d5f…          one job
GET /shifts/pending-workers?hidden=true&shiftId=8d2d…        one shift
GET /shifts/pending-workers?hidden=true&exit=denied
GET /shifts/pending-workers?hidden=true&shiftId=8d2d…&exit=kicked&limit=50
```

| Param | Type | Default | Notes |
|---|---|---|---|
| `hidden` | boolean | `false` | `true` flips to the exited side |
| `jobId` | string | all jobs | Scope to one job |
| `shiftId` | string | all shifts | Scope to one shift |
| `exit` | `left` \| `denied` \| `kicked` | all three | How they went. Ignored unless `hidden` |
| `status` | `pending` \| `approved` \| `confirmed` | see below | What they **were** when they went |
| `limit` | int 1–200 | `100` | |

Requires auth. **Every filter is optional and they combine.**

### `status` defaults differently on each side

- **Default list** — `status` defaults to `pending`, which is what it has always meant. A
  call with no query at all behaves exactly as before.
- **Hidden list** — `status` defaults to **all**. A worker who was `confirmed` and then
  kicked keeps `confirmed`, so defaulting to `pending` here would hide most of them.

Pass `status` explicitly when you want one bucket.

## 2b. `GET /jobs/pending-workers`

The job-level list takes the same flag:

```
GET /jobs/pending-workers                              unchanged
GET /jobs/pending-workers?hidden=true                  everyone off the job
GET /jobs/pending-workers?hidden=true&exit=kicked
GET /jobs/pending-workers?hidden=true&jobId=1d5f…
```

| Param | Type | Default |
|---|---|---|
| `hidden` | boolean | `false` |
| `exit` | `left` \| `denied` \| `kicked` | all three |
| `jobId` | string | all jobs |
| `limit` | int 1–500 | `100` |

It has no `status` or `shiftId` — a job worker's status is only `pending`/`joined`, and
there is no shift to scope by. Its response shape is its own (`{ jobs, total }`, grouped by
job, not by shift); only the worker objects gained the new fields.

**`total` respects the flag.** On the hidden list it counts hidden workers, so a badge
built from it says what you would expect.

### Scoping to a job or a shift

One endpoint serves all three scopes, and the response shape never changes — it is always
grouped job status → shifts → workers, even when you asked for a single shift and there can
only be one entry. Do not expect a flat array for the narrow cases.

- **Shift detail screen** → `?shiftId=`
- **Job detail screen** → `?jobId=`
- **The employer's overview** → neither

`jobId` and `shiftId` can be sent together; they simply both apply. Sending a `shiftId`
that is not in the given `jobId` returns an empty list rather than an error.

**These are filters, not authorisation.** Ownership is always the caller's own jobs, so an
id belonging to another employer returns an **empty list**, not a 403 — there is no way to
probe someone else's shifts with it. Do not treat empty as "not found"; it also means
"nobody hidden here", which is the normal case.

### `status` means "what they were", not "what they are"

A worker who was `confirmed` and then kicked comes back as
`status: "confirmed", exit: "kicked"`. The status is frozen at the moment they went — it
is the state they would return to if recruited back, not a claim that they are still
confirmed.

So `?status=pending&exit=denied` = "applications I turned down", and
`?status=confirmed&exit=kicked` = "people I removed after taking them on". Those are two
very different lists and the pairing is how you get each.

---

## 3. Response

Identical structure to `/pending-workers` — job status → shifts → workers:

```jsonc
{
  "job": [
    {
      "jobStatus": "joined",
      "shifts": [
        {
          "shiftId": "00f606ec-…",
          "jobId": "1d5f…",
          "title": "Phục vụ quán cà phê",
          "startTime": "2026-09-05T11:00:00.000Z",
          "endTime": "2026-09-05T15:00:00.000Z",
          "workers": [
            {
              "id": "e5b5fe44-…",
              "name": "Bao Huynh",
              "image": "https://…",
              "exit": "denied",
              "exitAt": "2026-09-03T00:42:26.773Z",
              "leftAt": null,
              "deniedAt": "2026-09-03T00:42:26.773Z",
              "kickAt": null
            }
          ]
        }
      ]
    }
  ]
}
```

```ts
type WorkerList = {
  job: Array<{
    jobStatus: string            // job_user status, or "unknown" when null
    shifts: Array<{
      shiftId: string
      jobId: string
      title: string | null       // the job's title
      startTime: string
      endTime: string
      workers: Array<{
        id: string
        name: string
        image: string | null
        exit: "left" | "denied" | "kicked" | null
        exitAt: string | null    // ISO 8601
        leftAt: string | null
        deniedAt: string | null
        kickAt: string | null
      }>
    }>
  }>
}
```

### The new fields

Five, on the worker objects of **both** endpoints and **both** sides of the flag:

```ts
exit:      "left" | "denied" | "kicked" | null
exitAt:    string | null      // the timestamp of whichever exit happened
leftAt:    string | null      // ← the raw columns
deniedAt:  string | null
kickAt:    string | null
```

- With `?hidden=true` they are always set.
- Without it they are always `null`, by definition — that list is workers with no exit.

**`exit` and `exitAt` are the ones to render.** At most one of the three timestamps is ever
set, so `exit` already tells you which, and `exitAt` is that one's value. The raw columns
are there if you want a specific one without re-deriving — e.g. "denied on 03/09"
regardless of what happened since.

Do not branch your row component on which side you fetched; branch on `exit`.

### `jobStatus` can be `"unknown"`

`job_user.status` is nullable — an invited worker who never applied has no status. Those
rows are bucketed under the literal string `"unknown"`, which is **not** one of the job
status values. Handle it as its own group or fold it into your catch-all; do not parse it
as an enum.

`title` is the **job's** title, not the shift's, despite sitting on the shift object.

---

## 4. Wording the three exits

They are not interchangeable, and getting them wrong reads badly to an employer looking
back at their own decisions:

| `exit` | What happened | Suggested label |
|---|---|---|
| `left` | The worker withdrew, or their leave request was granted | "Đã rời ca" |
| `denied` | The employer turned down their application | "Đã từ chối" |
| `kicked` | The employer removed them after taking them on | "Đã cho nghỉ" |

`left` is the worker's decision; the other two are the employer's. Colour and icon them
apart — an employer scanning the list should be able to tell at a glance which departures
were theirs.

Sort by `exitAt` descending if you want the most recent decisions first; the API returns
rows in query order, not sorted by exit time.

---

## 5. Bringing someone back

There is no "unhide" endpoint, and there does not need to be. **A hidden worker is restored
by the normal flows**, which clear the exit automatically:

- the worker re-applies → `POST /shifts/:shiftId/apply`
- the employer accepts them → `PUT /shifts/:shiftId/workers` with
  `{ type: "status", action: "accept" }`
- the employer sets their status → `PATCH /employer/shifts/:shiftId/users/:userId`

Any of those clears all three timestamps, and the worker moves back to the active list on
the next fetch.

**A re-application does not notify the employer.** They already decided about this worker
once, and the point of keeping the row is that they are not asked again. So a worker
reappearing in `/pending-workers` may do so silently — refresh the list rather than relying
on a push to tell you.

If you offer a "mời lại" action from this screen, use the accept endpoint above; it both
clears the exit and puts them back on the shift.

---

## 6. Building the screens

### Overview — beside the pending list

```
[ Chờ duyệt (3) ]  [ Đã ẩn (12) ]

Đã ẩn:
  [ Tất cả ]  [ Đã rời ]  [ Đã từ chối ]  [ Đã cho nghỉ ]     ← ?exit=

  Phục vụ quán cà phê · 05/09 18:00–22:00
     Bao Huynh        Đã từ chối · 03/09
     Nguyễn A         Đã cho nghỉ · 02/09
```

- Fetch with no filters on open; the chips map to `?exit=`.
- Group by shift as the response already does — the nesting is job status → shift →
  workers, so you can render it straight through.
- Empty is the normal state for a healthy employer. Say so ("Chưa có ai bị ẩn") rather than
  showing a spinner-shaped void.
- There is no count endpoint. If you want a badge, sum `workers.length` from the response
  you already fetched.

### Job detail — `?jobId=`

A section under the job's worker list. Same rendering; the response still nests by shift,
which is what you want here — an employer looking at one job cares which shift each
departure was from.

### Shift detail — `?shiftId=`

The one place you can flatten. There will be at most one shift in the response, so:

```ts
const workers = res.job.flatMap(j => j.shifts).flatMap(s => s.workers)
```

Pair it with `GET /shifts/:shiftId/workers`, which is the *active* roster for that shift
and already carries its own `exit` field for the rows it chooses to show. The two answer
different questions — the roster is "who is on this shift", this is "who is not, and why" —
so pick one per section rather than merging them.

---

## 7. Checklist

1. Add `?hidden=true` to the pending-worker call you already make — `/shifts/pending-workers`
   or `/jobs/pending-workers`. No new endpoint, and without the flag nothing changes.
2. Render from `exit`, not from which side you fetched — both carry the field.
3. `status` defaults to `pending` without the flag and to *all* with it.
4. Word `left` / `denied` / `kicked` differently; `left` was the worker's own decision.
5. Treat `status` as "what they were when they went", and pair it with `exit` for the
   useful lists.
6. Handle `jobStatus: "unknown"` as a real bucket.
7. To restore someone, use the existing accept/apply flows — they clear the exit. Then
   refetch both lists.
8. An unknown `jobId`/`shiftId`, or one belonging to another employer, returns an **empty
   list**, never a 403 — do not render it as "not found".
