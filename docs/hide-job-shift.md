# Hiding a job or a shift — mobile

A worker can dismiss a job or a single shift from their own feed. Two new endpoints, one
new field, and one behaviour change on search.

| | |
|---|---|
| `PUT /jobs/:jobId/hidden` | hide or unhide a job |
| `PUT /shifts/:shiftId/hidden` | hide or unhide one shift |

---

## 1. What hiding is — and is not

**Hiding is the worker tidying their own feed.** It is entirely separate from applying,
leaving, and being removed:

|  | Who decides | Employer sees it | Changes their place on the job |
|---|---|---|---|
| **Hidden** | the worker | **no** | **no** |
| `left` / `denied` / `kicked` | worker / employer | yes | yes |

A worker can hide a job they are **still on** and stay on it — the shift is still theirs,
they just do not want it in their search results. They can hide a job they have **never
applied to**, which is the common case: "not interested, stop showing me this".

The employer has no endpoint that surfaces it, and no count includes it.

---

## 2. `PUT /jobs/:jobId/hidden`

```bash
# hide
curl -X PUT '{{baseUrl}}/jobs/{{jobId}}/hidden' \
  -H 'Authorization: Bearer {{token}}' \
  -H 'Content-Type: application/json' \
  -d '{ "hidden": true }'

# unhide
  -d '{ "hidden": false }'
```

```jsonc
→ 200 { "jobId": "1d5f…", "hidden": true, "hiddenAt": "2026-09-06T13:22:01.412Z" }
```

`hidden` is required — there is no toggle, you send the state you want. That makes a
double-tap idempotent instead of flipping it back.

## 3. `PUT /shifts/:shiftId/hidden`

Same shape:

```jsonc
PUT /shifts/{{shiftId}}/hidden
{ "hidden": true }

→ 200 { "shiftId": "4cecacb8…", "hidden": true, "hiddenAt": "2026-09-06T13:22:01.412Z" }
```

Both work whether or not the worker has ever applied. Nothing else on their row is touched
— status, consent and any exit are left exactly as they were.

---

## 4. What disappears

### `POST /jobs/search`

- A **hidden job** is gone from the results entirely.
- A **hidden shift** is gone from that job's `shifts[]`. If it was the job's only matching
  shift, the job drops out too — same as the existing shift filters.

### `GET /jobs/:jobId`

- **Hidden shifts are gone** from `shifts[]`.
- The **job itself still loads.** Opening it by deep link, from a chat, or from a saved
  list works normally — hiding affects discovery, not access.
- A new field says so:

```jsonc
{
  "id": "1d5f…",
  "title": "Phục vụ quán cà phê",
  "hidden": true,          // ← new
  "status": "joined",
  "exit": null,
  "shifts": [ … ]
}
```

**Use `hidden` to offer "bỏ ẩn".** Without it the worker has no way back: the job is not in
search, so the detail screen is the only place they can undo it.

`hidden` is a plain boolean and is `false` for a signed-out viewer.

---

## 5. Do not confuse `hidden` with `exit`

They arrive side by side on job detail and mean opposite things:

| Field | Set by | Means |
|---|---|---|
| `hidden` | the worker, via these endpoints | "I don't want to see this" |
| `exit` | leaving, denial, removal | "I am not on this any more" |

Both can be true at once — someone who was kicked and then hid the job. Render the exit as
the status and the hide as a filter toggle; they are not alternatives.

A hidden shift **does not** appear in job detail at all, so you will never see `hidden` on
a shift row. The three exit fields (`exit`, `exitAt`, and the raw timestamps) still do —
see [job-detail-exit-visibility.md](./job-detail-exit-visibility.md).

---

## 6. Suggested UI

**In search results.** Long-press or an overflow menu on the job card → "Ẩn công việc
này". Remove the card optimistically and show an undo snackbar — the call is cheap and
reversible, and without the snackbar the only way back is finding the job again.

**On a shift row.** Same, scoped to the one shift: "Ẩn ca này".

**On job detail.** When `hidden` is true, show a banner — "Bạn đã ẩn công việc này khỏi tìm
kiếm" — with a "Bỏ ẩn" button. This is the only recovery path, so do not skip it.

**No "hidden jobs" list exists.** If you want a screen where a worker reviews and restores
everything they have dismissed, that needs a new endpoint — ask and it can be added.

---

## 7. Things that did not change

- Applying, leaving, confirming, and every employer screen behave exactly as before.
- Hiding does **not** withdraw an application. A worker who hides a job they applied to is
  still in the employer's pending queue, and will still be approved or denied.
- `GET /shifts` (their own upcoming shifts) **ignores** hiding — a shift they are rostered
  on still appears there, because that list is their commitments, not a feed. Hiding is
  about discovery.

That last one is deliberate but worth checking against your design: if you would rather a
hidden shift also vanish from "my shifts", say so.

---

## 8. Checklist

1. Add `PUT /jobs/:jobId/hidden` and `PUT /shifts/:shiftId/hidden`, sending explicit
   `{ hidden: true | false }`.
2. Add `hidden: boolean` to your job-detail model.
3. Show a banner + "Bỏ ẩn" on job detail when `hidden` — it is the only way back.
4. Optimistic removal + undo snackbar in search.
5. Do not treat `hidden` as an exit; they are independent and can both be set.
6. Expect hidden shifts to be **absent** from job detail, not flagged.
