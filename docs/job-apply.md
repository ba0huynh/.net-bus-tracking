# Applying for a job — mobile integration

**Endpoint:** `POST /jobs/:jobId/apply`
**Auth:** required.
**Server:** [`job.route.ts`](../src/modules/job/job.route.ts) → [`job_user.service.ts`](../src/modules/job_user/job_user.service.ts)

Applying is a single call that either puts the worker on the job or explains why it
could not. Every outcome — success and failure alike — comes back as **HTTP 200** in a
`{ message, data }` envelope, with `message` already translated for the caller.

---

## 1. The request

```http
POST /jobs/:jobId/apply
Authorization: <session>
Content-Type: application/json
Accept-Language: vi        // or en — decides the language of `message`

{
  "idVisibilityConsent": true,
  "invitedByUserId": "…",
  "form": [
    { "formId": "…", "value": "Yes" },
    { "formId": "…", "value": "Size L" }
  ]
}
```

| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| `idVisibilityConsent` | `boolean` | no | `false` | Must be `true` when the job requires it — see `id-consent-required` below. |
| `invitedByUserId` | `string` | no | — | Set when the worker arrived through an invite link. |
| `form` | `{ formId, value }[]` | no | `[]` | Answers to the job's application form. Both fields are strings. |

An empty body `{}` is valid for a job with no form and no consent requirement.

### Choosing the language of `message`

The server reads, in order: `x-locale` / `x-language`, then standard `accept-language`
(q-values honoured, `en-GB` matches `en`). Supported: **`vi`** (default) and **`en`**.
Send one of these on every request and the `message` comes back ready to display.

---

## 2. The response — always `{ message, data }`

```jsonc
// joined immediately
{ "message": "Bạn đã tham gia công việc này", "data": { "status": "joined" } }

// needs the employer to approve
{ "message": "Đã gửi đơn ứng tuyển, đang chờ duyệt", "data": { "status": "pending" } }

// rejected
{ "message": "Bạn đã ứng tuyển công việc này rồi", "data": { "error": "was-applied" } }
```

`message` is **always present** — never null, never missing — so you can bind it to a
toast or banner without a guard. It is the user-facing sentence; `data` is what your
code branches on.

> **`data` is either `{ status }` or `{ error }`, never both.** Check `data.error`
> first; if it is absent, read `data.status`.

### Success — `data.status`

| Value | Meaning | Suggested UI |
|---|---|---|
| `"joined"` | On the job immediately — auto-verified, or the job needs no approval. | Success state, move them to the job screen; shifts can be applied for now. |
| `"pending"` | Waiting on the employer. | Submitted state, "awaiting approval". Do **not** show shift actions yet. |

### Failure — `data.error`

| Code | Why | What the user should do |
|---|---|---|
| `user-not-found` | The signed-in account could not be loaded. | Treat as a session problem — re-authenticate. |
| `leave-job-recently` | They left this job within the last 24h; re-applying is blocked. | Show the message and disable the button. It clears on its own. |
| `id-consent-required` | The job requires consent to share identity documents and `idVisibilityConsent` was not `true`. | Show the consent prompt, then retry with `idVisibilityConsent: true`. |
| `missing-required-form` | One or more **required** form fields were not answered. | Send them back to the form. Every required `formId` must appear in `form`. |
| `was-applied` | They already have an application on this job. | Show current status instead of the apply button. |

`id-consent-required` and `missing-required-form` are the two worth designing for —
both are recoverable in-place, and both are avoidable if you check the job detail before
enabling the button.

---

## 3. Avoiding the avoidable failures

The job detail endpoint tells you in advance what this job demands:

- `requiresIdVisibilityConsent` → show the consent checkbox and send
  `idVisibilityConsent: true`.
- the job's form fields, each with a `required` flag → make sure every required
  `formId` is present in `form` before you submit.

Doing that turns two of the five failures into something the user never sees.

---

## 4. Errors that are *not* in the envelope

The envelope only covers outcomes the service reports. These are ordinary HTTP failures:

| Situation | Status |
|---|---|
| Not signed in | `401` |
| Body fails validation (e.g. `form` is not an array) | `400` |
| No such job | `500` — the service assumes the job exists |

The last one is a known rough edge: applying to a non-existent `jobId` fails inside the
service rather than returning a clean `404`. Do not depend on the status; make sure the
job id came from a real listing.

---

## 5. Side effects worth knowing

- **The employer gets a push notification** naming the applicant and whether the
  application is approved or pending.
- **A socket event fires** on the job room: `job_worker_apply`, carrying
  `{ id, name, username, image, jobId, status }`. If the employer has the worker list
  open, it updates live — no refetch needed.
- **Form answers are saved** as part of the same call when `form` is non-empty.

---

## 6. Reference — every outcome in both languages

| `data` | `vi` | `en` |
|---|---|---|
| `{ status: "joined" }` | Bạn đã tham gia công việc này | You have joined this job |
| `{ status: "pending" }` | Đã gửi đơn ứng tuyển, đang chờ duyệt | Application sent — waiting for approval |
| `{ error: "user-not-found" }` | Không tìm thấy tài khoản của bạn | We could not find your account |
| `{ error: "leave-job-recently" }` | Bạn vừa rời công việc này, vui lòng thử lại sau | You just left this job, please try again later |
| `{ error: "id-consent-required" }` | Công việc này yêu cầu bạn đồng ý chia sẻ giấy tờ tùy thân | This job requires you to agree to share your identity documents |
| `{ error: "missing-required-form" }` | Vui lòng điền đầy đủ các câu hỏi bắt buộc | Please answer all the required questions |
| `{ error: "was-applied" }` | Bạn đã ứng tuyển công việc này rồi | You have already applied for this job |

Prefer `message` over mapping these yourself — new outcomes get a translated message
automatically, and the server will not compile without one. Keep the `data.error` codes
for **branching**, not for display.

---

## 7. Suggested implementation

```ts
const res = await api.post(`/jobs/${jobId}/apply`, {
  idVisibilityConsent,
  form: answers,          // [{ formId, value }]
});

toast(res.message);       // already localised

if (res.data.error) {
  switch (res.data.error) {
    case "id-consent-required":   return openConsentSheet();
    case "missing-required-form": return openFormScreen();
    case "was-applied":           return refreshJobStatus();
    case "user-not-found":        return signOut();
    case "leave-job-recently":    return disableApplyButton();
  }
}

// success
setJobStatus(res.data.status);   // "joined" | "pending"
```

The same `{ message, data }` envelope is used by `POST /shifts/:shiftId/apply` — see
its `shift.apply.*` messages — so one response handler can serve both.
