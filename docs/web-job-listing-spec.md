# Public job pages for the website — build spec

**Audience:** the AI agent building the JobFling marketing site (TanStack Start + shadcn/ui).
**Source of truth:** the mobile app's `home-worker` and `job-detail-worker` screens. This
document restates them for the web; you do not need the mobile repo.

## What these pages are for

A visitor who has never heard of JobFling lands here — usually from a shared link — and
has one question: *is this real?* The pages answer it by showing **actual open jobs with
real employers, real pay, real addresses and real dates**, then invite them to download
the app to apply.

Two pages, both fully public, both read-only:

| Route | Purpose |
|---|---|
| `/jobs` | The job feed. Everything currently open, newest work first. |
| `/job/$jobId` | One job in full. **This exact path is already hardcoded in the app's share button** — do not rename it. |

**There is no applying on the web.** No auth, no forms, no favouriting. Every action a
visitor might reach for resolves to one thing: *get the app*. That constraint is the
whole design.

---

## 1. The API

Base URL in `VITE_API_URL` (or your framework's equivalent). Both endpoints work with
**no `Authorization` header** — the server reads the token if present and ignores its
absence. Send no token from the website.

Also set `VITE_CDN_URL`: image fields come back as either a full `https://…` URL or a
bare storage path. Prefix bare paths with the CDN URL. A helper:

```ts
export function imageUrl(source: string | null | undefined): string | null {
  if (!source) return null;
  if (source.startsWith("http") || source.startsWith("data:")) return source;
  return `${import.meta.env.VITE_CDN_URL}/${source}`;
}
```

### 1.1 Job feed — `POST /jobs/search`

Send JSON. Every field is optional; these are the defaults you want:

```jsonc
{
  "limits": 20,
  "loadedIds": [],      // ids already on screen — the server excludes them
  "categories": [],
  "schedule": false,
  "showAllJobs": false
}
```

Pagination is **exclusion-based, not offset-based**: to load page two, send the ids you
already have in `loadedIds` and the server returns the next batch excluding them. Keep
accumulating. When a response comes back with fewer than `limits` items, you are at the
end — there is no `hasMore` flag and no cursor.

Response is a bare array:

```jsonc
[
  {
    "id": "9c1f…",
    "title": "Warehouse night shift",          // string | null
    "description": "<p>HTML string</p>",       // string | null — HTML, see §4
    "contactNumber": "0901234567",             // string | null
    "requiresIdentityVerification": false,
    "requiresIdVisibilityConsent": false,
    "minimumPayment": 250000,                  // number | null, VND
    "maximumPayment": 400000,                  // number | null, VND
    "employer": {
      "id": "u_1", "name": "Trần Minh", "username": "tranminh",
      "image": "https://cdn…/users/u_1/profile",
      "idVerified": true, "allowDirectMessages": true
    },
    "place": { "name": "Kho Bình Tân", "address": "12 Đường số 7, Bình Tân, TP.HCM" }, // nullable
    "images": ["https://cdn…/a.jpg"],
    "shifts": [{ "id": "s_1", "startTime": "2026-09-02T01:00:00.000Z" }]
  }
]
```

Note what the feed payload does **not** include: shift end times, per-shift pay, worker
counts. Those are detail-only. Do not invent them in the card.

### 1.2 Job detail — `GET /jobs/:jobId`

No body. Returns one object. Same job fields as above, plus:

```jsonc
{
  "id": "9c1f…",
  "title": "Warehouse night shift",
  "description": "<p>HTML</p>",
  "contactNumber": "0901234567",
  "allowApplication": true,
  "approvalRequired": true,
  "requiresIdentityVerification": false,
  "requiresIdVisibilityConsent": false,
  "status": null,                              // the viewer's own status — always null for the web, ignore it
  "place": {                                   // nullable
    "name": "Kho Bình Tân",
    "address": "12 Đường số 7, Bình Tân, TP.HCM",
    "location": { "latitude": 10.75, "longitude": 106.6 }
  },
  "images": ["https://cdn…/a.jpg"],
  "employer": {
    "id": "u_1", "name": "Trần Minh", "username": "tranminh",
    "image": "https://cdn…", "idVerified": true, "allowDirectMessages": true,
    "isBlocked": false, "isFollowing": false, "isMuted": false   // viewer-relative, ignore on web
  },
  "shifts": [
    {
      "id": "s_1",
      "startTime": "2026-09-02T01:00:00.000Z",
      "endTime": "2026-09-02T09:00:00.000Z",
      "paymentAmount": 300000,                 // number | null, VND, per worker
      "numberOfWorkers": 5,                    // number | null
      "currentWorkerCount": 2,                 // counts approved + confirmed only
      "approvalRequired": true,
      "status": null,                          // viewer-relative, ignore
      "request": null                          // viewer-relative, ignore
    }
  ]
}
```

**A missing job returns an error body, not a 404 you can rely on.** Guard with
`if (!job?.id) throw notFound()` and render your 404 route.

Fields marked *viewer-relative* describe the signed-in worker's own relationship to the
job. With no token they are always null/false. Render nothing from them.

### 1.3 Fetching in TanStack Start

Feed goes in a route loader so it is server-rendered and indexable. Detail likewise —
these pages exist to be crawled and shared, so client-only fetching defeats the purpose.

```ts
// src/routes/job.$jobId.tsx
export const Route = createFileRoute("/job/$jobId")({
  loader: async ({ params }) => {
    const res = await fetch(`${API_URL}/jobs/${params.jobId}`);
    const job = await res.json();
    if (!job?.id) throw notFound();
    return job;
  },
  head: ({ loaderData }) => ({
    meta: seoTags(loaderData),   // see §6
  }),
});
```

Infinite scroll on `/jobs` is a client concern: SSR the first page from the loader, then
append with `useInfiniteQuery`, passing the accumulated ids as `loadedIds`.

---

## 2. Design tokens

The app's palette, as CSS variables. Put these in your Tailwind theme so the site and the
app read as one product.

```css
:root {
  --background: #FFFFFF;
  --surface:    #F5F5F5;
  --foreground: #111827;
  --muted-fg:   #6B7280;
  --border:     #E5E7EB;
  --primary:    #0284C7;   /* links, active states, primary buttons */
  --primary-subtle: #E0F2FE;
  --success:    #16A34A;   /* money, verified */
  --success-subtle: #F0FDF4;
  --warning:    #F59E0B;   /* ID-verification requirement */
  --danger:     #EF4444;
}

.dark {
  --background: #0F0F0F;
  --surface:    #1C1C1E;
  --foreground: #F9FAFB;
  --muted-fg:   #9CA3AF;
  --border:     #2C2C2E;
  --primary:    #38BDF8;
  --primary-subtle: #1A2A3F;
  --success:    #22C55E;
  --success-subtle: #052E16;
  --warning:    #F59E0B;
  --danger:     #EF4444;
}
```

Support both themes — the app does, and the site should follow `prefers-color-scheme`.

**Shape and weight**, taken from the app so the two feel related:

- Radius: `12px` on images and cards, `8px` on small controls, `999px` on badges.
- Body text `14px`, job title `18px` in the card / `20px` on the detail page, section
  headings `17px`, captions `12px`.
- Titles and money are `font-bold`; labels and badges `font-medium`/`font-semibold`.
- The app separates blocks with a **single hairline border, not shadows or raised cards**.
  On the detail page especially: flat sections divided by `border-b`, on the page
  background. Resist the urge to make everything a shadcn `<Card>` — see §4.

**Money is always VND, formatted with thousands separators and a trailing `đ`:**

```ts
const vnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(n)}đ`;
// 300000 → "300.000đ"
```

**Dates use the `vi-VN` locale** — this is a Vietnamese product. Times are ISO strings in
UTC; render them in the viewer's local zone.

---

## 3. `/jobs` — the feed

A single-column list, `max-w-2xl` centred. No sidebar, no filter rail: the app has
filtering, the website is a shop window. One `<article>` per job, separated by a hairline
`border-b`, generous `p-5` padding. This is deliberately *not* a grid of cards — the app's
list is a continuous feed and the vertical rhythm is what makes it feel like a live
marketplace rather than a static landing page.

Above the list, a short header block: a one-line pitch and a download CTA. Below the last
job, the CTA again ("See hundreds more in the app").

### The job card, top to bottom

1. **Employer row.** Avatar (`h-11 w-11 rounded-full`), name in `font-semibold`, and
   `@username` in muted text beneath. If `employer.idVerified`, overlay a
   `BadgeCheck` icon in `--success` on the avatar's top-right corner — that badge is a
   large part of the "is this legit" answer, so do not drop it.
2. **Pay row.** A `Banknote` icon in `--success` and the range in `16px` bold:
   - both values present and different → `250.000đ - 400.000đ`
   - both present and equal, or only one → the single amount
   - neither → the literal text **"Liên hệ"** (contact for rate)
   To its right, a muted pill: `{n} ca làm` (n shifts).
3. **Requirement badges**, only when the flags are set. Rounded-full, `12px` text:
   - `requiresIdentityVerification` → amber background (`--warning` at 15% alpha),
     "Yêu cầu xác minh danh tính"
   - `requiresIdVisibilityConsent` → sky background (`--primary` at 15% alpha),
     "Phải đồng ý chia sẻ CCCD"
4. **Title.** `18px` bold, clamped to 2 lines.
5. **Description.** Strip the HTML to plain text and clamp to 3 lines — do not render
   HTML in the card, only on the detail page. Follow with a "Xem thêm" link that goes to
   the detail page (the app expands inline; on the web the link is more useful).
6. **Location**, when `place` is present: a `MapPin` icon in muted grey with `place.name`
   in `font-medium`, then `place.address` on the next line, single-line truncated.
7. **Images**, when any: a horizontal strip of `rounded-xl` thumbnails, roughly 16:10.
   One image spans the full width; several scroll horizontally with the first peeking the
   next. Lazy-load them.
8. **The 7-day availability strip** — copy this one carefully, it is the single most
   convincing element on the card. Seven columns, today first. Each column: the weekday
   abbreviation above a `32px` rounded square holding the day number. A day with at least
   one shift is filled with `--primary` and white text; a day without is a faint grey
   (`rgba(128,128,128,0.08)`) with muted text. Derive it by bucketing
   `shifts[].startTime` into local calendar days.
9. **Footer:** a single primary "Xem chi tiết" link to `/job/$jobId`. The app has
   apply/message/share buttons here; on the web there is only the one destination.

Make the whole card a link to the detail page, with the title as the accessible name.

### States

- **Loading:** skeleton cards matching the real layout — avatar circle, two text bars, a
  pay bar, the seven day squares. Not a spinner; the list should not reflow.
- **Empty:** should effectively never happen unfiltered, but handle it — a short line and
  the download CTA.
- **Error:** a retry button. Never a blank page; this URL gets shared.

---

## 4. `/job/$jobId` — the detail page

`max-w-2xl` centred, sections stacked and separated by a hairline `border-b`, each with
`p-4`. Flat blocks on the page background — the app deliberately does **not** use raised
cards here, and matching that is what makes the page feel like the app rather than a
generic job board.

Order, top to bottom:

1. **Employer header.** Avatar with the verified badge, name, `@username`. On the web the
   follow/mute/block/message controls have nowhere to go — replace the whole row of them
   with a single subtle "Xem trên ứng dụng" link.
2. **Job title.** `20px` bold.
3. **Requirement badges.** Same two as the card, same colours.
4. **Images.** One image → full width, `220px` tall, `rounded-xl`. Several → a horizontal
   snap-scrolling carousel, each slide slightly narrower than the container so the next
   peeks. Clicking opens a lightbox.
5. **Description.** Heading "Mô tả công việc", then the HTML from `description`.
   **Sanitize it** — it is employer-authored. Use `isomorphic-dompurify` with a tight
   allow-list (`p, br, strong, em, u, ul, ol, li, h1-h4, a`), strip all attributes except
   `href`, and force `rel="nofollow noopener" target="_blank"` on links. Style the result
   with `@tailwindcss/typography` (`prose prose-sm dark:prose-invert`).
6. **Location**, when `place` is present. The app shows an interactive map; on the web a
   **static map image** is enough and far cheaper — centre on
   `place.location.{latitude,longitude}` at ~zoom 13 with a single pin. Below it, a 📍
   line with `place.name` and `place.address`, and a "Chỉ đường" link to
   `https://www.google.com/maps/search/?api=1&query={lat},{lng}`.
7. **Contact**, when `contactNumber` is present. Label "Số liên hệ", the number, and a
   copy-to-clipboard button. Keep it: a real phone number is strong evidence the listing
   is genuine.
8. **Shifts** — the substance of the page. Heading "Ca làm việc có sẵn ({n})". Group by
   calendar day, days ascending, shifts within a day by start time. Each day gets a
   header — `Thứ Hai, ngày 2/9` (append `/2027` only when the year differs from now) —
   and a muted count pill. Under it, one card per shift, `rounded-xl` with a `1px` border:
   - **Time row:** a clock icon in a `--primary-subtle` rounded square, then
     `08:00 → 17:00`, then a green pill with the duration (`8.0 giờ`). Compute duration as
     the absolute difference in hours to one decimal.
   - **Capacity row**, when `numberOfWorkers` is set: a people icon and
     `{currentWorkerCount}/{numberOfWorkers} người`. When the shift is full, add an amber
     "Đã đủ người" pill. `currentWorkerCount` counts only accepted workers, so it is a
     truthful "spots left" — surface it.
   - **Pay row**, when `paymentAmount` is set: right-aligned, "Lương" in muted text and
     the amount in `18px` bold `--success`.
   - **Approval hint**, when `approvalRequired`: just a small `ClipboardClock` icon in
     `--warning` in the card header, with a tooltip explaining the employer must approve
     the application. Not a full-width banner — it is a caveat, not news.
   - **No apply button.** In its place, the first shift card carries a "Ứng tuyển trong
     ứng dụng" button that opens the app store; the rest carry nothing.
9. **Sticky bottom bar.** Where the app has Apply, the web has the download CTA: app
   badges for both stores, plus a line like "Ứng tuyển miễn phí trên ứng dụng JobFling".
   Sticky on mobile widths, inline at the end on desktop.

### What to leave out

Everything driven by a signed-in viewer: `status`, `shifts[].status`, `shifts[].request`,
`employer.isFollowing/isMuted/isBlocked`, the application form, the ID-consent dialog, the
instant-approval dialog, leaving a job. Without a token they are all null or false, and
rendering them would show a logged-out visitor a state that cannot be theirs.

---

## 5. Copy

Vietnamese first; the app is bilingual (vi/en) so structure the strings for i18n even if
you ship only Vietnamese at launch.

| Where | Vietnamese | English |
|---|---|---|
| Feed heading | Việc làm đang tuyển | Open jobs |
| Pay unknown | Liên hệ | Contact for rate |
| Shift count pill | {{count}} ca làm | {{count}} shifts |
| Availability label | Lịch 7 ngày tới | Next 7 days |
| See more | Xem thêm | See more |
| Card CTA | Xem chi tiết | View details |
| ID verification badge | Yêu cầu xác minh danh tính | ID verification required |
| ID sharing badge | Phải đồng ý chia sẻ CCCD | Must agree to share ID |
| Description heading | Mô tả công việc | Job description |
| Directions | Chỉ đường | Directions |
| Contact label | Số liên hệ | Contact number |
| Shifts heading | Ca làm việc có sẵn ({{count}}) | Available shifts ({{count}}) |
| Capacity | {{current}}/{{total}} người | {{current}}/{{total}} workers |
| Shift full | Đã đủ người | Full |
| Pay label | Lương | Payment |
| Duration | {{hours}} giờ | {{hours}} hours |
| Approval tooltip | Nhà tuyển dụng cần duyệt trước khi bạn nhận ca này. | The employer must approve you for this shift. |
| Primary CTA | Ứng tuyển trong ứng dụng | Apply in the app |
| Bottom bar | Ứng tuyển miễn phí trên ứng dụng JobFling | Apply free on the JobFling app |

---

## 6. SEO

This is the point of the exercise: these pages should rank and should preview well when
pasted into Zalo, Messenger and Facebook.

- **Title:** `{job.title} — {employer.name} | JobFling`. Fall back to
  `Việc làm tại {place.name}` when the title is null.
- **Description:** the first ~155 characters of the stripped description; if empty, build
  one from pay, location and shift count.
- **`og:image`:** `images[0]` when present, else a branded fallback. Set
  `og:type=website`, `twitter:card=summary_large_image`.
- **`JobPosting` structured data** on the detail page — this is what gets you into Google
  Jobs. Map: `title`, `description` (the HTML), `hiringOrganization` from `employer.name`,
  `jobLocation` from `place.address` + coordinates, `employmentType: "PART_TIME"`,
  `datePosted`, `validThrough` from the last shift's `endTime`, and `baseSalary` from the
  shift `paymentAmount` values with `currency: "VND"` and `unitText: "DAY"`.
- **Canonical** `/job/{id}`. The feed paginates by exclusion, so page two has no stable
  URL — mark the feed `index,follow` and do not attempt paginated canonicals.
- A **sitemap** of job ids, regenerated on a schedule. Jobs come and go; a stale sitemap
  full of dead ids hurts more than it helps, so drop ids the API no longer returns.

---

## 7. Definition of done

1. `/jobs` server-renders 20 real jobs and appends more on scroll via `loadedIds`.
2. `/job/$jobId` server-renders one job with employer, images, description, location,
   contact and day-grouped shifts.
3. Both work with no auth and no token sent.
4. HTML descriptions are sanitized before rendering.
5. Nothing viewer-relative is rendered.
6. Money reads `250.000đ`; dates read in `vi-VN`; times in the viewer's zone.
7. Light and dark both work.
8. Every action leads to the app store.
9. `JobPosting` JSON-LD validates in Google's Rich Results Test.
10. A shared `/job/{id}` link previews with the job's own title and image.
