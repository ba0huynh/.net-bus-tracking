# Auto-hide on exit — mobile

A per-worker setting: when they come off a job or shift, dismiss it from their feed
automatically instead of making them do it by hand.

**One new field on the user, no new endpoint.**

---

## 1. The setting

```jsonc
GET /users/me
{
  "id": "e5b5…",
  "name": "Bao Huynh",
  "autoHideOnExit": false,      // ← new
  …
}
```

Toggle it through the existing user patch:

```bash
curl -X PATCH '{{baseUrl}}/users' \
  -H 'Authorization: Bearer {{token}}' \
  -H 'Content-Type: application/json' \
  -d '{ "autoHideOnExit": true }'
```

**Default `false`**, and deliberately so: a worker denied one shift usually still wants to
see the job. Silently hiding it would look like the listing had vanished. This is for
people who never want to see a rejection again.

---

## 2. What it does

With it **on**, the moment the worker comes off something, `hiddenAt` is stamped on the
same row in the same write:

| Event | What gets hidden |
|---|---|
| Worker leaves a shift | that shift |
| Worker leaves a job | the job **and** every upcoming shift they were on |
| Employer denies their shift application | that shift |
| Employer removes them from a shift | that shift |
| Employer grants a leave request | that shift |

Hidden means gone from `POST /jobs/search` and from `GET /jobs/:jobId`'s `shifts[]` — see
[hide-job-shift.md](./hide-job-shift.md) for the full effect.

With it **off** (the default) nothing changes: the exit is recorded, the job stays in
search, and the worker can still hide it by hand.

---

## 3. Three rules worth knowing

**It only ever sets a hide, never clears one.** Turning the setting *off* does not
un-hide anything already dismissed — those were real dismissals, and reversing them would
resurrect work the worker had put behind them. If you offer the toggle, do not imply that
switching it off restores anything.

**An existing manual hide is preserved.** If they had already hidden a job and are later
kicked from it, `hiddenAt` keeps its original timestamp rather than being overwritten.

**Coming back clears it.** Re-applying, or the employer approving them back on, wipes the
hide along with the exit — being back on something you cannot see is not a state worth
having. This applies whether the hide was automatic or manual.

---

## 4. The `hidden` field still tells you the truth

Nothing new to read per job or shift. `GET /jobs/:jobId` already returns:

```jsonc
{ "hidden": true, "exit": "kicked", "exitAt": "2026-09-06T14:00:00.000Z" }
```

A job with `exit` set **and** `hidden: true` is the auto-hide having fired. `hidden: true`
with `exit: null` is a manual dismissal. You do not need to distinguish them — both offer
the same "Bỏ ẩn" action.

---

## 5. Suggested UI

**Settings → Tìm kiếm việc làm**, one switch:

> **Tự động ẩn việc đã rời**
> Ẩn công việc và ca làm khỏi tìm kiếm khi bạn rời hoặc bị từ chối.

Two things to say in the UI, because both surprise people otherwise:

- Turning it **off** does not bring back what was already hidden.
- A hidden job can still be opened by link, and unhidden from its detail screen.

**Do not turn it on by default** or migrate anyone into it. It changes what a worker sees
without them acting, and the honest default is the one that shows them everything.

---

## 6. Checklist

1. Add `autoHideOnExit: boolean` to your user model.
2. Add the switch, patched through `PATCH /users`.
3. Say in the copy that switching it off does not restore past hides.
4. Nothing else changes — the per-job `hidden` flag and the unhide endpoints are unchanged.
5. Leave it off by default.
