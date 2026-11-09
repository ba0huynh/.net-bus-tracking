# Pending workers across all jobs (employer view) — mobile integration

**Endpoint:** `GET /jobs/pending-workers`
**Auth:** required. Scoped to the signed-in employer — you never pass an id.
**Server:** [`job_user.service.ts`](../src/modules/job_user/job_user.service.ts) → `getEmployerPendingWorkers`

One call returns every applicant still waiting on a decision, across **all** jobs the
signed-in account owns, already grouped by job. It is the backing call for an
"Applications" inbox and for the badge on it.

This is the **job application** queue. It is not the same as
`GET /shifts/pending-workers`, which is the shift roster queue — see
[§5](#5-versus-getshiftspending-workers) before wiring both up, because they are easy to
confuse.

---

## 1. Request

| Query param | Type | Default | Notes |
|---|---|---|---|
| `limit` | `int` 1–500 | `100` | Caps the underlying **(job, worker) rows**, not the number of jobs. See the warning in §3. |

```http
GET /jobs/pending-workers        HTTP/1.1
GET /jobs/pending-workers?limit=50
Authorization: Bearer <token>
```

There is no `status` param — pending is the whole point of the endpoint. There is no
cursor either; `limit` is the only control.

---

## 2. The response

```jsonc
{
  "jobs": [
    {
      "jobId": "9c1f…",
      "title": "Warehouse night shift",
      "workers": [
        {
          "id": "u_123",
          "name": "Trần Minh",
          "username": "tranminh",
          "image": "https://cdn…/users/u_123/ profile",
          "invitedByUserId": null
        }
      ]
    }
  ],
  "total": 1
}
```

`jobs` is always an array and `workers` is always an array — both empty rather than
`null`, so you can map without guarding. `total` is always a number.

### `jobs[]`

| Field | Type | Notes |
|---|---|---|
| `jobId` | `string` | Use it to deep-link into the job, and as the `:jobId` for the accept/reject calls in §4. |
| `title` | `string \| null` | **Nullable** — jobs can be saved without a title. Render a placeholder like "Untitled job"; do not assume a string. |
| `workers` | `array` | Never empty: a job only appears when it has at least one pending applicant. |

### `jobs[].workers[]`

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | The worker's user id. This is the `:id` for the profile call in §4. |
| `name` | `string` | Always present. |
| `username` | `string` | Always present. Note this is the lowercase handle — the cased `displayUsername` is **not** in this payload, so show `name` as the primary label here. |
| `image` | `string` | Always a full URL. Falls back to a default avatar, so it is never null and never needs a placeholder. |
| `invitedByUserId` | `string \| null` | Non-null means this worker was **invited** by that user rather than applying cold. Good hook for an "Invited" chip. |

### `total`

The true number of pending applications across all the employer's jobs, counted
independently of `limit`. Use it for the tab badge.

**It can be larger than the number of workers in `jobs`.** When `total` exceeds what you
received, the list was truncated — see §3.

---

## 3. The `limit` trap

`limit` applies to the flat `(job, worker)` rows *before* they are grouped. It does not
limit jobs, and it does not round to a job boundary.

With `limit=100` and an employer who has 3 jobs with 60 pending applicants each:

- you get 100 worker entries, not 180
- the third job is missing entirely
- **the second job is cut off mid-list** — it will show 40 of its 60 applicants, with
  nothing in the payload saying so

Practical guidance:

- Compare `total` against the number of workers you actually received. If `total` is
  larger, the list is incomplete — say so in the UI ("Showing 100 of 180") rather than
  implying the employer has seen everything.
- Do not compute per-job counts from this endpoint and present them as authoritative.
  For one job's full list use `GET /jobs/:jobId/workers?status=pending`.
- Raising `limit` to 500 covers all realistic employers today, at the cost of a bigger
  payload.

Ordering is **newest job first, then workers alphabetically by name**, and it is stable
between calls — the list will not reshuffle on pull-to-refresh.

---

## 4. What to do with an entry

This endpoint is read-only. The actions live on the existing per-job routes:

| Action | Call |
|---|---|
| Open the full worker dossier | `GET /jobs/:jobId/workers/:id/profile` — see [worker-profile-employer.md](./worker-profile-employer.md) |
| See one job's full applicant list | `GET /jobs/:jobId/workers?status=pending` |
| Accept / reject | the job-worker handling route for that job |

`:jobId` comes from the enclosing `jobs[]` entry and `:id` from the worker — you already
have both, so tapping a row needs no extra lookup.

---

## 5. Versus `GET /shifts/pending-workers`

Both exist and they answer different questions. Wiring one to the other's screen is the
likely mistake here.

| | `GET /jobs/pending-workers` | `GET /shifts/pending-workers` |
|---|---|---|
| Queue | Applied to the **job**, awaiting approval | Applied to a **shift** on a job they are already on |
| Grouped by | job → workers | job status → shift → workers |
| Response root | `{ jobs: [...], total }` | `{ job: [...] }` (note: singular `job`) |
| Has a total | yes | no |
| `image` | full URL | raw storage path — needs prefixing client-side |

If your screen shows a single combined "needs attention" badge, sum `total` from this
endpoint with a count derived from the shift endpoint; there is no one call that returns
both.

---

## 6. Empty and error states

| Situation | Status | Body |
|---|---|---|
| No pending applicants anywhere | `200` | `{ "jobs": [], "total": 0 }` |
| Employer owns no jobs at all | `200` | `{ "jobs": [], "total": 0 }` |
| Not signed in / bad token | `401` | auth error |
| `limit` outside 1–500 or not a number | `400` | validation error |

An empty result is a `200`, never a `404`. The two empty cases are indistinguishable
from this payload — if you want to tell "no applicants yet" apart from "you have not
posted a job yet", check `GET /jobs/employer` as well.

---

## 7. Notes

- **Ownership is enforced server-side** by `jobs.user_id = <you>`, so the payload can
  only ever contain your own jobs. There is nothing to filter client-side.
- **A worker pending on two of your jobs appears twice**, once under each job. If you
  render a flat list, de-duplicate on `id` yourself — but the two entries are genuinely
  separate decisions, so grouping by job is usually what you want.
- **There is no "applied at" timestamp.** `job_user` does not store one, so the list
  cannot be sorted by recency of application and no "2 days ago" label is possible
  without a schema change.
