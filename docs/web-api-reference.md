# JobFling public API — reference for the website

Everything the website needs to list jobs and show one job. Written against the live
server implementation, not against a client wrapper.

**Two endpoints, both anonymous:**

| Method | Path | Returns |
|---|---|---|
| `POST` | `/jobs/search` | An array of open jobs |
| `GET` | `/jobs/:jobId` | One job in full |

---

## 1. Connecting

Base URL goes in an env var, e.g. `VITE_API_URL`. Requests are plain JSON.

### 1.1 Send no `Authorization` header

Both endpoints call an *optional* auth guard: they read a bearer token if one is present
and carry on without it. Send nothing. Every field described below as "viewer-relative"
then comes back null or false — see §5.

### 1.2 Headers to send

| Header | Value | Effect |
|---|---|---|
| `Content-Type` | `application/json` | Required on the POST. |
| `x-locale` | `vi` or `en` | Language for server-generated messages. |
| `x-timezone` | IANA zone, e.g. `Asia/Ho_Chi_Minh` | Optional. |

`x-locale` must be a **bare language code**. A full BCP 47 tag like `vi-VN` matches
nothing in the server's catalogue and it silently falls back to `accept-language`. Split
on `-` and lowercase before sending.

### 1.3 Images — the two endpoints differ, and this will bite you

| Endpoint | `images[]` | `employer.image` |
|---|---|---|
| `POST /jobs/search` | **raw storage keys** — `jobs/abc/1.jpg` | full URL |
| `GET /jobs/:jobId` | **full URLs** — `https://cdn…/jobs/abc/1.jpg` | full URL |

The search endpoint aggregates the raw image key straight out of the database; the detail
endpoint runs each one through the CDN helper first. Do not assume either. Put every
image through one resolver:

```ts
// VITE_CDN_URL, no trailing slash
export function imageUrl(source: string | null | undefined): string | null {
  if (!source) return null;
  if (source.startsWith("http") || source.startsWith("data:")) return source;
  return `${import.meta.env.VITE_CDN_URL}/${source}`;
}
```

A user with no avatar gets a default image URL from the server, so `employer.image` is
never null. Job `images` can be an empty array.

---

## 2. `POST /jobs/search`

### 2.1 Request

Every field is optional and every field has a server default. For a public listing:

```jsonc
{
  "limits": 20,
  "loadedIds": []
}
```

Full schema:

| Field | Type | Default | Notes |
|---|---|---|---|
| `limits` | `number` | `20` | Max jobs returned. |
| `loadedIds` | `string[]` | `[]` | Job ids to exclude. This is how you paginate — see §2.4. |
| `categories` | `string[]` | `[]` | Category ids. A job matches if it has **any** of them. |
| `minimumHourlyPayment` | `number \| null` | – | Filters shifts by pay ÷ hours. |
| `minimumTotalPayment` | `number \| null` | – | Filters shifts by pay per shift. |
| `location` | `{ latitude, longitude, radius } \| null` | – | `radius` in **metres**. Restricts to jobs whose place falls inside it. |
| `schedules` | `{ startTime, endTime }[]` | `[]` | ISO strings. Keeps shifts that fit inside one of these windows. |
| `schedule` | `boolean` | `false` | **Do not set true.** It matches against the *signed-in* user's saved availability, and with no token the server returns `[]` immediately. |
| `showAllJobs` | `boolean` | `false` | `false` = shifts starting from now. `true` = also the past week, and jobs with no upcoming shifts at all. Leave `false` for a public listing: an expired job is bad evidence. |

Sending an unknown field, or `schedule: true` with no token, is not an error — you just
get an empty array. If the feed is unexpectedly empty, check the body first.

### 2.2 What the server includes

A job is returned only when **all** of these hold:

- `visibility` is `public` (staff-only jobs never appear anonymously),
- it has at least one shift starting **after now and within the next month** (with
  `showAllJobs: false`),
- the employer has not blocked the viewer — irrelevant anonymously.

So the feed is inherently "open work in the next 30 days". There is no archive.

### 2.3 Response

A bare JSON array — no envelope, no total, no page metadata.

```jsonc
[
  {
    "id": "9c1f…",
    "title": "Ca đêm kho Bình Tân",              // string | null
    "description": "<p>HTML</p>",                // string | null — see §4
    "contactNumber": "0901234567",               // string | null
    "requiresIdentityVerification": false,
    "requiresIdVisibilityConsent": false,

    "minimumPayment": 250000,                    // number | null — VND
    "maximumPayment": 400000,                    // number | null — VND

    "employer": {
      "id": "u_1",
      "name": "Trần Minh",
      "username": "tranminh",
      "image": "https://cdn…/users/u_1/profile", // full URL, never null
      "idVerified": true,
      "allowDirectMessages": true
    },

    "place": {                                   // nullable — a job need not have one
      "name": "Kho Bình Tân",
      "address": "12 Đường số 7, Bình Tân, TP.HCM"
    },

    "images": ["jobs/9c1f/1.jpg"],               // RAW KEYS — see §1.3
    "shifts": [
      { "id": "s_1", "startTime": "2026-09-02T01:00:00.000Z" }
    ]
  }
]
```

**`minimumPayment` / `maximumPayment`** are computed from the shifts' own pay amounts:
the min and max across the shifts returned. Both are null when no shift has a pay amount
set — render "contact for rate", not "0đ". They are equal when every shift pays the same.

**`shifts[]` carries only `id` and `startTime`.** Pay, end time, capacity and approval are
deliberately stripped from the feed. At most **20 shifts per job**, earliest first. Use
them for a "next N days" availability strip and nothing else — the detail endpoint has
the rest.

**Result order is not specified.** The query has no `ORDER BY`; the database returns rows
in whatever order it finds them, and it is not guaranteed stable between calls. Do not
label the feed "newest first". If you need a deterministic order, sort client-side —
earliest upcoming shift is the most useful key.

### 2.4 Pagination is exclusion-based

There is no offset, no cursor, no `hasMore`.

```ts
let loadedIds: string[] = [];
async function nextPage() {
  const page = await post("/jobs/search", { limits: 20, loadedIds });
  loadedIds = [...loadedIds, ...page.map(j => j.id)];
  return { page, done: page.length < 20 };   // short page = end of the list
}
```

Because ordering is unspecified, `loadedIds` is what makes paging correct — it is the
only thing preventing repeats. Keep accumulating it for the whole session; do not reset
it between pages. It grows unbounded in theory, but the corpus is a 30-day window, so in
practice it stays small.

---

## 3. `GET /jobs/:jobId`

No body, no query params.

### 3.1 Response

```jsonc
{
  "id": "9c1f…",
  "title": "Ca đêm kho Bình Tân",          // string | null
  "description": "<p>HTML</p>",            // string | null
  "contactNumber": "0901234567",           // string | null
  "allowApplication": true,
  "approvalRequired": true,
  "requiresIdentityVerification": false,
  "requiresIdVisibilityConsent": false,

  "status": null,                          // viewer-relative → always null anonymously

  "place": {                               // nullable
    "name": "Kho Bình Tân",
    "address": "12 Đường số 7, Bình Tân, TP.HCM",
    "location": { "latitude": 10.75, "longitude": 106.6 }
  },

  "images": ["https://cdn…/jobs/9c1f/1.jpg"],   // FULL URLs here

  "employer": {
    "id": "u_1", "name": "Trần Minh", "username": "tranminh",
    "image": "https://cdn…", "idVerified": true, "allowDirectMessages": true,
    "isFollowing": false, "isMuted": false, "isBlocked": false   // viewer-relative
  },

  "shifts": [
    {
      "id": "s_1",
      "jobId": "9c1f…",
      "title": "Ca 1",                     // string | null — the shift's own label
      "startTime": "2026-09-02T01:00:00.000Z",
      "endTime": "2026-09-02T09:00:00.000Z",
      "paymentAmount": 300000,             // number | null — VND, per worker
      "numberOfWorkers": 5,                // number | null — places on the shift
      "currentWorkerCount": 2,             // number — see below
      "approvalRequired": true,
      "status": null,                      // viewer-relative
      "request": null                      // viewer-relative
    }
  ]
}
```

**`shifts[]` here is richer but also filtered:** starting after now, within **30 days**,
**at most 20**, ordered by `startTime` ascending. A job with more or later shifts still
returns only that window — do not present the array as the job's complete schedule.

**`currentWorkerCount` counts only workers who actually hold a place** (approved and
confirmed). Applicants awaiting a decision, and anyone who left or was removed, are not
counted. So `currentWorkerCount / numberOfWorkers` is a truthful "spots filled" and worth
showing. It can exceed `numberOfWorkers` if an employer over-fills a shift; clamp the
display, don't assume.

**`approvalRequired` on a shift can be overridden to `false`** for members of an
auto-verified worker group. Anonymously you always get the job's real setting.

### 3.2 Errors

| Situation | Status | Body |
|---|---|---|
| No such job | `404` | `{ "message": "No job found" }` |
| Malformed id | `404` | same |

This is a real HTTP 404, so `res.ok` / `res.status` is reliable — route it to your
not-found page. There is no soft-delete state to handle: a job that stops being returned
is simply gone.

Also treat a `200` whose body has no `id` as a miss. Nothing should produce it, but the
guard is one line and the alternative is rendering an error object as a job.

---

## 4. `description` is untrusted HTML

`description` on both endpoints is **HTML authored by the employer in a rich-text editor**
and stored verbatim. It is not sanitized server-side and it is not Markdown.

Sanitize before rendering. Suggested allow-list:

```ts
import DOMPurify from "isomorphic-dompurify";

export const safeDescription = (html: string) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p","br","strong","b","em","i","u","ul","ol","li","h1","h2","h3","h4","a","span"],
    ALLOWED_ATTR: ["href"],
    ADD_ATTR: ["target", "rel"],
  });
```

Force `target="_blank" rel="nofollow noopener"` on any surviving anchor. For a plain-text
excerpt — card snippets, meta descriptions — strip tags and collapse whitespace rather
than rendering and truncating HTML, which can cut mid-tag:

```ts
const excerpt = (html: string, max = 155) => {
  const text = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
};
```

---

## 5. Fields to ignore anonymously

These describe the **signed-in viewer's own** relationship to the job. With no token they
are always null or false, and rendering them would show a visitor a state that cannot be
theirs.

| Field | Anonymous value |
|---|---|
| `status` (job root) | `null` |
| `shifts[].status` | `null` |
| `shifts[].request` | `null` |
| `employer.isFollowing` / `isMuted` / `isBlocked` | `false` |

For completeness, the values they can take when a token *is* sent: job status is
`pending | joined | left | kicked | null`; shift status is
`pending | approved | confirmed | rejected | left | kicked | null`; request is
`leave | swap | null`. The website needs none of them.

---

## 6. Types, units and formats

| Thing | Format | Notes |
|---|---|---|
| Money | integer VND | No decimals, no currency field. `300000` → `300.000đ`. |
| Timestamps | ISO 8601 UTC | `2026-09-02T01:00:00.000Z`. Render in the viewer's zone. |
| Ids | opaque strings | Do not parse or sort by them. |
| Coordinates | `{ latitude, longitude }` numbers | Note the object key order is lat/lng, unlike GeoJSON. |
| `place.address` | single formatted string | Not structured — do not try to split it into city/district. |

A ready-made money formatter:

```ts
export const vnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(n)}đ`;
```

TypeScript types you can paste:

```ts
export type JobSearchItem = {
  id: string;
  title: string | null;
  description: string | null;
  contactNumber: string | null;
  requiresIdentityVerification: boolean;
  requiresIdVisibilityConsent: boolean;
  minimumPayment: number | null;
  maximumPayment: number | null;
  employer: {
    id: string; name: string; username: string;
    image: string; idVerified: boolean; allowDirectMessages: boolean;
  };
  place: { name: string; address: string } | null;
  images: string[];                     // raw keys
  shifts: { id: string; startTime: string }[];
};

export type JobDetail = {
  id: string;
  title: string | null;
  description: string | null;
  contactNumber: string | null;
  allowApplication: boolean;
  approvalRequired: boolean;
  requiresIdentityVerification: boolean;
  requiresIdVisibilityConsent: boolean;
  status: null;                         // anonymously
  place: {
    name: string; address: string;
    location: { latitude: number; longitude: number };
  } | null;
  images: string[];                     // full URLs
  employer: {
    id: string; name: string; username: string; image: string;
    idVerified: boolean; allowDirectMessages: boolean;
    isFollowing: boolean; isMuted: boolean; isBlocked: boolean;
  };
  shifts: {
    id: string; jobId: string; title: string | null;
    startTime: string; endTime: string;
    paymentAmount: number | null;
    numberOfWorkers: number | null;
    currentWorkerCount: number;
    approvalRequired: boolean;
    status: null; request: null;        // anonymously
  }[];
};
```

---

## 7. Caching and freshness

The data is a rolling 30-day window and shifts fill up, so treat it as fresh-ish, not
static.

- Cache the feed for a minute or two at the edge; it is the same for every anonymous
  visitor, so it caches well.
- Cache a job detail similarly, but shorter — `currentWorkerCount` moves as people are
  approved, and a stale "2/5 spots" is the kind of small lie that undermines the trust
  the page exists to build.
- Regenerate any sitemap of job ids on a schedule and drop ids the search endpoint no
  longer returns. Jobs expire out of the window constantly; a sitemap full of 404s is
  worse than a smaller one.

## 8. A minimal client

```ts
const API = import.meta.env.VITE_API_URL;

const headers = {
  "Content-Type": "application/json",
  "x-locale": "vi",
};

export async function searchJobs(loadedIds: string[] = [], limits = 20) {
  const res = await fetch(`${API}/jobs/search`, {
    method: "POST",
    headers,
    body: JSON.stringify({ limits, loadedIds }),
  });
  if (!res.ok) throw new Error(`search failed: ${res.status}`);
  return (await res.json()) as JobSearchItem[];
}

export async function getJob(jobId: string) {
  const res = await fetch(`${API}/jobs/${jobId}`, { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`job failed: ${res.status}`);
  const job = (await res.json()) as JobDetail;
  return job?.id ? job : null;
}
```

Call both from server-side loaders so the pages render for crawlers and link previews.
