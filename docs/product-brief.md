# JobFling — product brief for the landing page

Everything the website team needs to describe the app accurately. Written from the
shipping app, not from a roadmap: **if it is in this document, it exists today.** Where
something is partial or deliberately absent, it says so.

---

## 1. In one line

**JobFling is a shift-work marketplace for Vietnam.** Employers post shifts; workers find
them, apply, and get approved — all in one app, on both sides.

Longer, for an opening paragraph:

> Most casual hiring in Vietnam happens in Facebook groups and Zalo chats: a shift is
> posted, replies pile up, the employer loses track of who confirmed, and nobody has a
> record afterwards. JobFling turns that into something structured — a job with real
> shifts, real pay per shift, a roster the employer can actually manage, and a work
> history both sides can point to.

---

## 2. Who it is for

**Two audiences, one app.** A person signs in once and switches between a *worker view*
and an *employer view*; the same account can do both. That is unusual and worth saying —
a café owner hiring weekend staff can also pick up shifts elsewhere.

| | |
|---|---|
| **Workers** | Students, part-timers, anyone taking casual or event shifts. They browse open shifts near them, apply, and manage what they have committed to. |
| **Employers** | Cafés, restaurants, shops, warehouses, event organisers — anyone staffing by the shift rather than by the salaried role. |

The market is Vietnam: the app is Vietnamese-first (with English), money is VND, phone
contact runs through Zalo, and identity verification uses the national ID card.

---

## 3. What makes it different

Four things that are genuinely built, and are the honest differentiators:

**Shifts are the unit, not jobs.** A job is a container; the actual thing is a shift with
a date, hours, pay and a headcount. A worker applies to *specific shifts*, not to a vague
posting — so both sides know exactly what has been agreed.

**Both sides are verified.** ID verification pairs a photo of a national ID card with a
liveness face scan. Employers can require it before anyone applies, and workers can see
which employers are verified before committing time.

**Two-way reviews.** Employers review workers and workers review employers, with a public
rating on both profiles. A worker's reliability and an employer's reputation are both
visible before either commits.

**It works for teams, not just individuals.** Organizations let several accounts manage
the same jobs, so a business is not one manager's phone.

---

## 4. Feature list

Grouped as a landing page would present it. Everything here ships today.

### For workers

- **Job feed with real filters** — by category, by distance from a point (radius in km),
  by minimum hourly *or* minimum total pay, and by whether the shift fits a saved
  availability schedule.
- **Shift-level detail** — every job shows its upcoming shifts with times, pay per worker,
  how many places are filled, and how many are left.
- **Apply to a job or straight to a shift**, with an employer's custom application form
  where they use one.
- **A calendar of everything committed to**, filterable by status, with pull-to-refresh.
- **Confirm attendance** so the employer knows you are actually turning up — and request
  to leave a shift when plans change, before or after the employer's lock time.
- **Job alerts** — save a location, radius and minimum pay, get a push when a matching job
  is posted.
- **Chat with employers** directly, including voice calls, where the employer allows it.
- **Bank account and payout QR** so getting paid does not need a separate conversation.
- **Public work history** — shifts worked, jobs done, reviews received.

### For employers

- **Post a job, then add shifts to it**, singly or as a repeating series (daily, weekly,
  monthly), with a duplicate action for shifts that differ only by their hours.
- **Per-shift pay, headcount, and an optional shorter "work duration"** for jobs like
  events where a worker only needs to be present for part of the window.
- **Slots** — split a shift into named positions and assign workers to them.
- **Approve or decline applicants**, at job level and at shift level, in bulk or one at a
  time, from a dedicated queue that shows everyone waiting across every job.
- **A full worker dossier** — identity, work history, reviews, groups, the answers to your
  application form, and their payout details when it is time to pay.
- **Custom worker fields** — your own columns on your own workers: staff id, uniform size,
  locker number. Private to you; workers never see them.
- **Worker groups**, including auto-verified groups whose members skip approval on your
  jobs.
- **Saved places** so a recurring venue is not retyped.
- **Organizations** — invite other accounts so a team shares the same jobs.
- **Payout by QR** — a VietQR transfer code generated from the worker's saved bank
  account, scannable from any Vietnamese banking app.

### Both sides

- Vietnamese and English, switchable in-app.
- Light and dark themes.
- Push notifications with a selectable notification sound, plus an in-app notification
  history.
- Direct messaging, with a per-user switch to turn it off.

---

## 5. What the app is careful about — worth saying on the page

These are real product decisions and they make good trust copy:

- **ID sharing is consented, per job.** An employer can require that applicants agree to
  share their ID document; the worker sees that requirement *before* applying, marked on
  the job card.
- **Verification data is encrypted and not shared with third parties.** (This is the
  wording already used in-app; keep it consistent.)
- **Leaving is final, and the app says so before you do it.** A worker who leaves a job
  leaves its upcoming shifts too, and is told before confirming.
- **Employers' private notes on workers are private** — custom fields are never shown to
  the worker they describe.

---

## 6. Tone and positioning

The app's own voice is plain, practical and slightly warm — not corporate. The donation
screen calls it "built and maintained by a single developer — with lots of love, late
nights, and way too much coffee."

That is a real asset for the landing page, and it suggests the positioning:

- **Do** sound like a working tool made by someone who understands the problem.
- **Do** lead with concrete things: a shift, a rate in VND, a date.
- **Don't** use enterprise-HR language — "workforce optimisation", "talent pipeline". The
  audience is a café owner who needs two people on Saturday.
- **Don't** claim AI, matching algorithms, or payroll processing. None of that exists.

---

## 7. What NOT to claim

The website will be wrong if it says any of these:

- **JobFling does not process payments.** Employers pay workers directly by bank transfer;
  the app generates a QR code to make that easier. No escrow, no payment holding, no fees
  on wages.
- **There is no payroll, tax, or contract handling.**
- **There is no desktop or web app for using the product.** It is a mobile app; the website
  is for discovery and download.
- **Shared team management is partial.** Organization members can *see* the organization's
  jobs, but acting on them — approving workers, managing rosters — is still limited to the
  account that posted each job. Do not promise full shared management yet.
- **No timesheets or clock-in/clock-out.** Attendance is a worker confirming they will
  turn up, not a punch clock.
- **No invoicing or reporting/analytics dashboards.**

---

## 8. Facts for the page

| | |
|---|---|
| Name | **JobFling** |
| Platforms | iOS and Android |
| Languages | Vietnamese, English |
| Market | Vietnam |
| Currency | VND |
| Price | Free to use for both workers and employers |
| Account | Email and password; one account covers both worker and employer use |

**Public job pages.** The site can list live jobs and give each one its own page — this is
already specified for the web team in [`web-job-listing-spec.md`](./web-job-listing-spec.md)
with the API in [`web-api-reference.md`](./web-api-reference.md). Those pages double as the
strongest possible proof the marketplace is real, and as the landing page's SEO surface.

**Deep links.** The app registers the `jobfling` scheme, and job links shared from the app
point at `{website}/job/{id}` — so that route must exist on the new site and should offer
the app when opened on mobile.

---

## 9. Suggested page structure

1. **Hero** — the one-liner, an app screenshot, store badges.
2. **Two paths** — "Looking for shifts" / "Hiring for shifts", each leading to its own
   section. The dual audience is the first thing to resolve for a visitor.
3. **For workers** — three or four features from §4, screenshot-led.
4. **For employers** — same treatment.
5. **Live jobs** — a strip of real open jobs pulled from the API. Evidence beats claims.
6. **Trust** — verification, two-way reviews, consented ID sharing (§5).
7. **Download** — store badges again.

Screenshots worth capturing: the job feed with the 7-day availability strip, a job detail
with its shifts, the employer's shift roster, and the worker profile with reviews.
