# Organizations

An organization lets several accounts work on the same jobs — a shop with two managers, a
company with a hiring team — instead of everything hanging off the one account that
happened to post the job.

**Read §6 before you build the management screens.** The shared *visibility* is in place;
most of the shared *control* is not yet enforced server-side, and the gap is specific.

---

## 1. The model

```
organization  { id, name, userId }        ← userId is the OWNER
organization_users { organizationId, userId, status }   ← the MEMBERS
```

Two roles, and no more:

- **Owner** — the account that created it. Not a member row; they are `userId` on the
  organization itself. Only they can rename it, invite, remove, or delete it.
- **Member** — a row in `organization_users`, `status` either `pending` (invited, has not
  accepted) or `joined`.

There are no per-member permissions. Every joined member has the same access as every
other joined member.

**A job belongs to an organization** through `jobs.organizationId`, set when the job is
created or updated. A job with no `organizationId` is personal to whoever posted it.

---

## 2. Endpoints

All under `/employer/organizations`, all require auth.

| | | Who |
|---|---|---|
| `POST /` | create one | anyone |
| `GET /` | the ones you own or belong to | anyone |
| `PATCH /:organizationId` | rename | owner |
| `DELETE /:organizationId` | delete it, **or** leave it | owner deletes / member leaves |
| `GET /:organizationId/users` | the member list | owner + joined members |
| `POST /:organizationId/users` | invite | owner |
| `DELETE /:organizationId/users` | remove members | owner |
| `PATCH /:organizationId/users/:userId` | accept your invitation | the invitee only |

### POST / — create

```jsonc
POST /employer/organizations
{ "name": "Quán Cà Phê ABC" }
→ 200 { "id": "org_1d5f…" }
```

The caller becomes the owner. Only the id comes back — keep it, or refetch the list.

### GET / — your organizations

```jsonc
→ 200
[
  {
    "id": "org_1d5f…",
    "name": "Quán Cà Phê ABC",
    "status": "joined",      // null when you are the owner
    "ownerId": "e5b5…",
    "isOwner": false
  }
]
```

Returns organizations you own **and** those you are in, including ones you have only been
invited to (`status: "pending"`). Branch on `isOwner` for the management UI, and surface
`status === "pending"` as an invitation with an Accept action.

`status` is `null` for an organization you own — you have no member row. Do not read
`status === "joined"` as "am I in this"; use `isOwner || status === "joined"`.

### PATCH /:organizationId — rename

```jsonc
PATCH /employer/organizations/org_1d5f…
{ "name": "Quán Cà Phê ABC — Chi nhánh 2" }
→ 200 { "id": "org_1d5f…", "name": "Quán Cà Phê ABC — Chi nhánh 2" }
→ 403 { "message": "Not your organization" }
```

`name` is required and must be non-empty.

### DELETE /:organizationId — delete or leave

One path, two meanings, decided by who you are:

- **Owner** → the organization is deleted. Its member rows go with it. `200 "Deleted
  organization {id}"`.
- **Member** → you leave; the organization is untouched. `200 "Left organization {id}"`.

Use the response text, or your own `isOwner`, to word the confirmation. **The owner's
version is destructive for everyone else** — confirm it properly, and say how many members
will lose access.

Deleting does **not** delete the organization's jobs. Each job's `organizationId` is set
to null and it becomes a personal job of whoever currently owns it — so the jobs survive,
but the shared view of them does not.

**A member leaving hands their organization jobs to the owner** — see
[When someone leaves](#4-when-someone-leaves-their-jobs-stay).

### GET /:organizationId/users — members

```jsonc
→ 200
[
  { "id": "u1", "name": "Bảo", "image": "https://…", "status": "joined" },
  { "id": "u2", "name": "Linh", "image": "https://…", "status": "pending" }
]
```

**The owner is not in this list** — they have no member row. Render them separately from
`ownerId` in `GET /`, or the list looks like it is missing someone.

`403` if you are only invited and have not accepted: a pending invitee cannot see who else
is in.

### POST /:organizationId/users — invite

```jsonc
POST /employer/organizations/org_1d5f…/users
{ "userIds": ["u2", "u3"] }
→ 200 { "invited": ["u3"] }
```

**`invited` is who was actually added**, and it can be shorter than what you sent —
someone already invited or already joined is skipped rather than erroring or being reset
to pending. Reconcile against `invited`, not against your request.

Each newly invited user gets a notification (`Lời mời tham gia tổ chức`) and a list row.
Re-inviting someone does not push at them again.

They join as `pending`. Nothing happens until they accept.

### DELETE /:organizationId/users — remove

```jsonc
DELETE /employer/organizations/org_1d5f…/users
{ "userIds": ["u2"] }
→ 200
{
  "removed": ["u2"],
  "transferredJobs": [
    { "id": "job_9a62…", "title": "Phục vụ quán cà phê" }
  ]
}
```

`removed` is only what was actually removed. **`transferredJobs` is the jobs that changed
hands as a result** — see the next section. Show them in the confirmation rather than
letting jobs quietly appear in someone else's list.

### PATCH /:organizationId/users/:userId — accept

```jsonc
PATCH /employer/organizations/org_1d5f…/users/u2
→ 200 { "status": "joined" }
→ 403 { "message": "Only your own invitation" }
→ 404 { "message": "No invitation to accept" }
```

`:userId` must be the signed-in user. Nobody accepts on anyone else's behalf, and the
owner cannot force a person in. The body is ignored — send nothing.

The owner gets a notification when someone accepts (`Thành viên mới trong tổ chức`).

---

## 3. What membership actually gets you today

**Jobs are filtered by organization, and joined members see them.**

`GET /jobs?organizationId=…` and `/init` take an `organizationId`:

- **omitted** → your *personal* jobs only, the ones with no organization
- **set** → that organization's jobs, visible to the owner and to every `joined` member

This is the working half of the feature. A member switching to an organization sees its
jobs in the employer list, with the same pending-worker counts as the owner.

Note the default: **omitting `organizationId` does not mean "everything"**, it means
"jobs with no organization". A member who never passes one sees an empty list and thinks
it is broken. Build the organization switcher before you ship the shared jobs.

**Members receive some notifications.** Joined members are notified alongside the owner
when a worker leaves a shift or asks to leave one (`Nhân sự rời ca làm`, `Yêu cầu xin rời
ca`). They do **not** currently receive the application, confirmation, or job-leave
notifications — those go to the job's owner only.

---

## 4. When someone leaves, their jobs stay

A member can post a job under the organization. That job is the organization's work, not
theirs personally — so **when they leave or are removed, any job they own that belongs to
that organization is transferred to the organization's owner**, in the same transaction as
the removal.

This applies to both ways out:

- the owner removing them — `DELETE /:organizationId/users`
- them leaving themselves — `DELETE /:organizationId`

What moves, precisely:

| Job | Moves? |
|---|---|
| Theirs, in **this** organization | **yes** → owner |
| Theirs, personal (no organization) | no |
| Theirs, in a **different** organization | no |
| Someone else's | no |

`jobs.userId` is the employer identity everywhere, so a transfer is not cosmetic:

- **The departing member loses access to jobs they created.** They will not appear in
  their job list at all afterwards — not under the organization, not personally. Warn
  before the action; this is the surprising part for the person leaving.
- **Workers see the new owner as the employer** on the job — profile, reviews, chat. The
  job itself, its shifts, and everyone on them are unchanged.
- The organization's owner picks up the pending-worker counts and notifications for those
  jobs from that moment on.

Both sides are notified when anything moves (`Công việc đã được chuyển giao` to the person
leaving, `Bạn nhận quản lý công việc mới` to the owner). No jobs moved means no
notification.

Deleting the whole organization is different: nothing is transferred, jobs simply detach
and stay with their current owners.

---

## 5. Notifications, in full

| Event | Who is told |
|---|---|
| You are invited to an organization | the invitee |
| An invitation is accepted | the owner |
| A worker leaves a shift | job owner + joined members |
| A worker asks to leave a shift | job owner + joined members |
| A worker applies to a job or shift | job owner **only** |
| A worker confirms a shift | job owner **only** |
| A worker leaves a job | job owner **only** |
| A member is removed, or leaves | both sides, but only if jobs changed hands |

See [notifications.md](./notifications.md) for the list endpoints these land in.

---

## 6. What is **not** shared yet

This is the important part. The organization is currently a **visibility and notification
grouping**, not a permission system. Everything that changes a job or its workers still
checks *"are you the account that posted this job?"* — `jobs.userId` — and a member is
not, so:

| A joined member cannot | What they get |
|---|---|
| Open a shift roster (`GET /shifts/:id/workers`) | `403 not_your_shift` |
| Approve, deny or kick a worker on a shift | the row is not found for them |
| Manage custom worker fields | `403 Not your job` |
| Read a worker's full profile on a job | owner-scoped |

So today a member can **see** the organization's jobs and get told when someone leaves a
shift, but cannot act on any of it.

**Do not design the member experience around shared management until this is closed.** The
fix is one shared "may act on this job" check — job owner **or** joined member of the
job's organization — applied to those endpoints, replacing the `jobs.userId = me` test.
That is a backend change; ask for it before building the screens.

Two related gaps worth knowing while you build:

- **Some employer endpoints check nothing at all**, so they appear to work for members —
  and equally for people with no connection to the job. Do not read "it worked in testing"
  as "members are allowed"; those are holes being closed, not the feature.
- **A job can be attached to any `organizationId`**, including one you are not in, because
  job create/update does not verify membership. Do not offer organizations the user is not
  in when picking one on the job form.

---

## 7. Suggested implementation

**Organization switcher.** `GET /employer/organizations` on load. Show "Cá nhân" (personal,
no `organizationId`) plus one entry per organization. The selection drives the
`organizationId` on the job list and `/init` — remember it across launches.

**Invitations.** Anything with `status: "pending"` in `GET /` is an invitation. Show it as
a card with Accept (`PATCH /:id/users/:me`) and Decline (`DELETE /:id`, the leave path).
The invite notification deep-links to `/employer/organizations/{id}`.

**Members screen** (owner only, though the list is readable by members). Owner from
`ownerId`, members from `GET /:id/users`, pending ones visually distinct. Invite by user
id — there is no invite-by-email or by-username endpoint, so you need a user picker that
already has ids.

**Errors.**

| Status | Meaning |
|---|---|
| 400 | body failed validation (e.g. empty `name`) |
| 401 | no or expired token |
| 403 | you are not the owner, or not a joined member |
| 404 | no such organization, or no invitation to accept |
