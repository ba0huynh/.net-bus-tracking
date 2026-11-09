# Reviews — mobile integration

**Write:** `POST /reviews` — [`review.route.ts`](../src/modules/review/review.route.ts)
**Read:** `GET /users/:userId/reviews` — [`user.route.ts`](../src/modules/user/user.route.ts)

A review is one person's rating of another, 1–5 with an optional comment. There is at
most **one review per (reviewer, reviewee) pair** — posting again edits the existing one
rather than adding a second.

---

## 1. Posting a review

```http
POST /reviews
Authorization: <session>
Content-Type: application/json

{
  "revieweeId": "e5b5fe44-…",   // required — the user being reviewed
  "rating": 5,                   // required — number, 1 to 5
  "comment": "Great worker"      // optional, may be null
}
```

### The body

| Field | Type | Required | Notes |
|---|---|---|---|
| `revieweeId` | `string` | yes | User id. Must exist, and must not be you. |
| `rating` | `number` | yes | **A JSON number, not a string.** `"5"` is rejected. Must be 1–5; decimals like `4.5` are accepted. |
| `comment` | `string \| null` | no | Omit it, or send `null` — both are fine. |

### Success — `200`

```jsonc
{
  "rating": "5",                                     // ⚠ a STRING, see below
  "comment": "Great worker",
  "reviewer": { "id": "…", "name": "…", "image": "…" },
  "reviewee": { "id": "…", "name": "…", "image": "…" }
}
```

**`rating` comes back as a string even though you send a number.** The column is
`numeric`, and the value is echoed after being converted for the database. Parse it
before doing arithmetic or comparing:

```ts
const rating = Number(response.rating);
```

The same is true of the read endpoint below. This is the single most likely thing to
break a star widget.

### Editing a review

Post again with the same `revieweeId`. The server upserts on the pair, so the old rating
and comment are overwritten. There is no `PUT`, no `DELETE`, and no review id — the pair
*is* the identity. In the UI this means "Edit review" and "Leave review" are the same
call; you only need to know whether one already exists (fetch the list first).

---

## 2. Failure cases

These are the ones you will actually hit. Only the first is a clean, designed response.

| Situation | Status | Body |
|---|---|---|
| Account not identity-verified | `400` | `{ "error": "You must verify your account to leave a review" }` |
| Not signed in | `401` | `{ "message": "Unauthorized" }` |
| Invalid body (bad rating, missing field, wrong type) | **`500`** | `{ "success": false, "message": "<a JSON-encoded Zod error>" }` |
| Reviewing yourself | **`500`** | database constraint error |
| `revieweeId` does not exist | **`500`** | database / null error |

**Validate on the client.** Three of those five are `500`s carrying a raw error string,
because the route parses the body without converting the failure into a `400`. Do not
try to parse those messages — check before sending:

- `rating` is a number between 1 and 5
- `revieweeId` is present and is **not** the signed-in user's id
- the reviewee is someone you can actually review

The verification gate is worth handling early: read `idVerified` off the signed-in user
and hide or disable the review control entirely rather than letting the request fail.
Its message is a fixed English string — it is not translated, so use your own copy.

---

## 3. Reading reviews

```http
GET /users/:userId/reviews?type=reviewers
```

| `type` | Meaning |
|---|---|
| `reviewers` *(default)* | Reviews written **about** this user — what others said about them. |
| `reviewees` | Reviews this user **wrote** about others. |

```jsonc
[
  {
    "rating": "5",
    "comment": "Great worker",
    "reviewer": { "id": "…", "name": "…", "image": "…" },
    "reviewee": { "id": "…", "name": "…", "image": "…" }
  }
]
```

- No auth required — this is public.
- Returns a plain array, `[]` when there are none. No pagination, no ordering guarantee;
  sort client-side if order matters.
- `rating` is a **string** here too.
- To show "4.7 (12 reviews)", compute it yourself:
  ```ts
  const ratings = reviews.map(r => Number(r.rating));
  const average = ratings.length
    ? ratings.reduce((a, b) => a + b, 0) / ratings.length
    : null;   // null, not 0 — an unreviewed user is not a zero-star user
  ```
  The employer worker-profile endpoint (`GET /jobs/:jobId/workers/:id/profile`) already
  returns `reviews.count` and `reviews.average` pre-computed — prefer that where you
  have it, and only compute manually here.

---

## 4. `image` is not normalised here

Both endpoints return `reviewer.image` / `reviewee.image` **straight from the database**,
unlike most of the API, which runs user images through the CDN helper first. In practice
the column holds a full `https://…` URL for social-login users, but it can also hold a
bare storage key.

So: if the value starts with `http`, use it as-is; otherwise prefix your CDN base. And
it can be `null` — fall back to your default avatar, since this endpoint does not
substitute one the way the profile endpoints do.

---

## 5. Suggested flow

1. On a user's profile, `GET /users/:userId/reviews` (default `type=reviewers`) and
   render the list plus a computed average.
2. Decide whether the signed-in user has already reviewed them by looking for their own
   id in `reviewer.id`. That drives "Leave a review" vs "Edit your review".
3. Gate the control on the signed-in user's `idVerified`.
4. On submit, `POST /reviews` with a numeric `rating`, then optimistically replace the
   existing entry (same `reviewer.id`) rather than appending.

---

## 6. Known rough edges (backend)

Flagged so you can code around them, and so we can fix them if they matter to you:

1. **Invalid input returns `500`, not `400`.** The route calls the schema's `parse`
   directly instead of going through the validator middleware the other routes use.
2. **Self-review and unknown reviewee reach the database** and fail there, rather than
   being caught with a clear message.
3. **`rating` is a string on the way out** while being a number on the way in.
4. **The verification message is hardcoded English**, not run through the i18n
   catalogue.

None of these block the integration — they just mean you should validate client-side and
coerce `rating` on the way in. Say the word and the server will return `400`s with codes
and a numeric `rating` instead.
