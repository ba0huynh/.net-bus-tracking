# AGENTS.md — Mobile App Architecture & Engineering Guide

> **Scope**: `jobfling/mobile`  
> **Framework**: React Native 0.88 with Expo SDK 58 & Expo Router  
> **State & Queries**: TanStack React Query (`@tanstack/react-query`) + Zustand  
> **Styling**: React Native `StyleSheet` + Theme Context (`useTheme()`)  
> **Type Check Command**: `bun x tsc --noEmit`  
> **Lint & Format**: Biome (`bun run lint`, `bun run format`, `bun run check`)

---

## 1. Directory Structure

```
mobile/
├── src/
│   ├── app/                # Expo Router file-based screens and routes
│   │   ├── (auth)/         # Authentication flow screens
│   │   ├── employer/       # Employer-specific screens (jobs, shifts, workers)
│   │   ├── worker/         # Worker-specific screens (shifts, applications)
│   │   ├── user/           # User profiles and accounts
│   │   └── _layout.tsx     # Root navigation stack and providers
│   ├── features/           # Domain feature slices (API, hooks, stores, components)
│   ├── views/              # High-level screen view implementations
│   ├── components/         # Reusable UI widgets and section containers
│   ├── hooks/              # Global custom hooks (form, platform, theme)
│   ├── entities/           # TypeScript interfaces and data models
│   ├── helpers/            # Utilities (storage, formatting, geometry)
│   ├── constants/          # Application constants (regex, routes)
│   └── i18n/               # Localization strings (vi, en)
```

---

## 2. Views & Navigation Map (`src/views/` & `src/app/`)

Screens are routed via Expo Router under `src/app/`, which delegates UI and lifecycle logic to components in `src/views/`.

### Core Views Map
| View Category | Folder in `src/views/` | Description |
|---|---|---|
| **Worker Home & Jobs** | `home-worker/`, `job-detail-worker/` | Job feed, nearby map, shift details, worker application form |
| **Employer Home & Jobs** | `home-employer/`, `job-create/`, `job-detail-employer/` | Employer dashboard, job creation/editing, place selection |
| **Shifts Management** | `shift-create/`, `shift-edit/`, `job-shift-list-employer/` | Shift creation, recurring shifts, shift slot management |
| **Worker Shift Schedule** | `my-shift/`, `shift-history/`, `shift-slots/` | Worker accepted shifts, upcoming calendar, attendance check-in |
| **Staff & Groups** | `worker-group/`, `organization-list/`, `organization-members/` | Internal staff list, "Nhóm quản lý" invitations and members |
| **Identity Verification** | `verification/`, `verification-codes/` | CCCD card scanner/uploader, review status, deletion requests |
| **Profile & Settings** | `profile/`, `employer-profile/`, `worker-profile-employer/` | Public & private profile screens, account settings |
| **Chat & Comms** | `chat/`, `chat-room/`, `chat-call/` | Direct messaging, shift group chats, audio/video call screen |
| **Notifications** | `notification-list/`, `notification-sound/` | System notifications, shift reminders, sound selector |

---

## 3. Features Pattern (`src/features/<feature>/`)

Each domain feature folder contains everything specific to that feature:
- `api/`: API call functions using Axios/fetch client (`<feature>.api.ts`).
- `keys/`: TanStack Query key factories and query invalidation helpers (`<feature>.keys.ts`).
- `hooks/`: Feature-scoped business hooks and query wrappers.
- `stores/`: Zustand stores for client-side transient state (`<feature>.store.ts`).
- `components/`: Specialized UI widgets belonging to this feature.

---

## 4. Architectural Rules & Gotchas

### 4.1 Form Management (`useForm`)
- Located at `src/hooks/form.hook.ts`.
- **Resetting**: `reset()` re-seeds both `formRef.current` and `baselineRef.current` using `initialValue`.
- **TypeScript Duplicate Keys (TS2783)**: When spreading `init` in `initialValue`, avoid duplicating literal keys that exist in `init` before the spread. Spread `...init` first, or compute overrides cleanly.
- **Pristine State**: Call `markPristine()` after successful saves to prevent unsaved changes warnings.

### 4.2 Identity Verification & Job Visibility Gate
- Unverified accounts (`!isUserIdVerified(auth?.user)`) cannot publish public jobs.
- The job form (`src/features/job/components/job-form/`) defaults `visibility` to `staff` if the user is unverified.
- Switching to `public` triggers `<ConfirmModal>` explaining that public job search requires verification, with a button to `/verification` and a "Để sau" button.
- It is shown every time the visibility is switched to `public`, not only the first; there is no stored "seen" flag any more (the old `@jobfling/seen_public_job_verify_notice:*` key may linger on devices, unused).

### 4.3 Internationalization (i18n)
- Primary locale: `vi` (Vietnamese). Secondary: `en` (English).
- Never hardcode user-facing strings in JSX.
- Store strings in `src/i18n/locales/vi/` and `en/` across standard namespaces:
  - `comp.json`: Reusable components (jobForm, buttons, modals).
  - `view.json`: Screen-specific copy.
  - `common.json`: Generic actions (save, cancel, confirm, reset, back).

### 4.4 Type Checking
Before finishing mobile changes, always run:
```bash
bun x tsc --noEmit
```
Ensure **0 errors** before completing work.

### 4.5 Shift Reports & Check-in / Check-out Media Verification
- The check-in and check-out popup uses [`CheckInOutModal`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/modals/check-in-out-modal.tsx) and the shift report button uses [`ShiftReportButton`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/shift-report-button.tsx). Both allow workers to optionally capture a photo, record a video (up to 60s), or pick from media library, plus leave a message/note for the employer. Workers can also send text-only reports without media.
- Media files are uploaded directly to `shift-reports/${shiftId}/${userId}/${generateRandomId()}` via `FileService` before dispatching to `POST /shifts/:shiftId/check-in`, `POST /shifts/:shiftId/check-out`, or `POST /shifts/:shiftId/reports`.
- Reports, check-in, and check-out entries are stored in `shift_user_reports` and displayed with previews on the employer's shift worker profile.

### 4.6 Theme Colors & Status Badges
- **Hex Color Formats**: In [`theme.context.tsx`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/hooks/contexts/theme.context.tsx), all color tokens (including `textMuted`) MUST be hex formatted (`#6B7280` rather than `"rgb(107, 114, 128)"`). Concatenating alpha channels (e.g. `color + "22"`) with `rgb(...)` generates invalid CSS strings and breaks views in React Native.
### 4.7 Worker Shift Detail View & Calendar Navigation
- When workers tap a shift card in the calendar schedule ([`MyShiftView`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/views/my-shift/my-shift-view.tsx) or [`ShiftCard`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/ShiftCard.tsx)), it navigates to `/shifts/${shiftId}` ([`ShiftDetailsScreen`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/app/shifts/[shiftId]/index.tsx)).
- Dedicated container view [`ShiftDetailWorkerView`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/views/shift-detail-worker/shift-detail-worker-view.tsx) displays:
  - Shift summary (date, hours, pay rate, payment status, status pill).
  - Attendance actions (confirm shift, check-in, check-out) via [`CheckInOutModal`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/modals/check-in-out-modal.tsx).
  - Workplace card with Google Maps link and employer/management group details.
  - Worker's slot position and relation to the shift.
  - Full chronologically sorted list of all check-in, check-out, and shift reports submitted by the worker with media preview (photo tap-to-zoom / video link), message text, and location coordinates.
  - Backend API: `GET /shifts/:shiftId/worker` returns the worker-tailored shift payload and report log.

### 4.8 Modal Presentation & In-Modal Camera Views
- **No Nested `<Modal>` on iOS**: On React Native (iOS UIKit), presenting a `<Modal>` on top of an already-visible `<Modal>` fails or is silently ignored (`Attempt to present RCTModalHostViewController on ... which is already presenting`).
- When implementing full-screen camera capture (e.g. [`AppCameraView`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/modals/app-camera-modal.tsx)) from within dialog modals (such as [`ModalUI`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/ui/modal.tsx) or [`CheckInOutModal`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/modals/check-in-out-modal.tsx)), do NOT render another `<Modal>`. Instead, switch the existing modal's mode to `fullscreen` (`disableSafeArea={true}`) and render `<AppCameraView>` directly as children.
- **Expo ImagePicker iOS Representation**: Avoid using `preferredAssetRepresentationMode: Compatible` when picking from the library because iOS `MediaHandler.swift` throws `FailedToReadImageException: Failed to read picked image` on certain video formats or HDR photos. Use `preferredAssetRepresentationMode: Automatic` with a fallback retry.

### 4.9 Shift Capacity & Nullable `numberOfWorkers`
- In database entities and backend APIs, `numberOfWorkers` is nullable (`number | null`). An unset or null value signifies unlimited capacity ("Không giới hạn").
- Views (such as [`ShiftDetailWorkerView`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/views/shift-detail-worker/shift-detail-worker-view.tsx)) must guard against `null`/`undefined` and render `t("common.unlimited", { defaultValue: "Không giới hạn" })` instead of directly interpolating `{shift.numberOfWorkers} người`, which renders as `" người"`.

### 4.10 Direct Map Location Filter
- When tapping the location filter button (`[Vị trí]`) in the worker job search feed ([`LocationFilter.tsx`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/views/home-worker/components/Filters/LocationFilter.tsx)), the map selector ([`MapSelectScreen`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/screens/MapSelect.tsx)) opens directly, bypassing the intermediate address search dialog.
- `MapSelectScreen` embeds floating address search (`MapAddressSearch`), map click pin selection, locate-me GPS button, a destructive `[Xóa bộ lọc]` button (which clears the active location filter and dismisses the map), and `[Áp dụng]`.

### 4.11 Desktop Sidebar Is One Layout (`components/desktop-shell.tsx`)
- On desktop web (`Platform.OS === "web" && width >= 768`) the sidebar is drawn **once**, by [`DesktopShell`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/desktop-shell.tsx) around the root `<Stack>` in [`app/_layout.tsx`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/app/_layout.tsx). Every route gets it — tabs, details, forms, authentication (`/signin`, `/signup`), screens added later — except `FULL_SCREEN_ROUTES` (`/chat/[chatId]/call`).
- **Never add `<DesktopSidebar />` to a page, view or nested layout**: it shows two sidebars. Before this, ~27 route files each wrapped themselves in a row with the sidebar; all of those wrappers were removed.
- `DesktopSidebar` ([`desktop-sidebar.tsx`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/desktop-sidebar.tsx)) picks its active item from `usePathname()`, not from tab navigator state, which is why it can sit outside the tabs. It holds the role badge, nav items (Profile shows the avatar when signed in), notifications with unread badge, switch account mode, download app, language, logout and footer.
- The shell keeps `children` in the same place in the tree whether or not the sidebar is drawn, so crossing 768px or opening sign-in does not remount the navigator.
- Tabs: on desktop `AnimatedTabBar` in [`bottom-tab.tsx`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/components/bottom-tab.tsx) returns `null` (no tab bar; the sidebar navigates). Its hooks stay above that return — a hook after a width-dependent early return crashes with "Expected static flag was missing". On phones the animated bottom bar and floating CTA are unchanged.
- On desktop, `headerShown: false` hides the stack header; screens that need a back button draw one in the page body. Screens still missing one are listed in [`DESKTOP_NAVIGATION_AUDIT.md`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/DESKTOP_NAVIGATION_AUDIT.md). The notifications, view mode, download app, language and logout rows in `profile-view.tsx` stay hidden on desktop (`isDesktop`), since the sidebar has them.

### 4.12 Centralized Responsive Hook (`hooks/responsive.hook.ts`)
- Use [`useResponsive()`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/hooks/responsive.hook.ts) instead of repeating manual window dimension checks and `Platform.OS === "web" && width >= 768`.
- Exports `BREAKPOINTS` (`phone: 0, tablet: 768, desktop: 768, largeDesktop: 1024`).
- Provides `{ width, height, os, isWeb, isIOS, isAndroid, isDesktop, isTablet, isPhone, isWide, isWideWeb, deviceType }`.
- Centralizes device categorization so future adjustments to tablet/desktop breakpoints only need to be updated in one place.

### 4.13 Shift List Place Filter Modal (`job-shift-list-employer-view.tsx`)
- In [`JobShiftListEmployerView`](file:///c:/Users/huynh/OneDrive/Documents/github/jobfling/mobile/src/views/job-shift-list-employer/job-shift-list-employer-view.tsx), place filtering is decoupled from the date/status filter modal.
- A dedicated `MapPin` button sits outside in the header toolbar, only rendered when `jobPlaces.length > 1`. If the job has 0 or 1 place attached, the button is hidden entirely.
- Tapping the button opens a Place Select Modal (`ModalUI`) displaying dynamic count badge, "Tất cả địa điểm", each workplace with checkbox selection, and "Chưa gắn địa điểm", filtering the shift schedule upon selection.

### 4.14 Login-Only Screens Use `RequireAuth` (`components/screens/RequireAuth.tsx`)
- A screen that cannot work without an account and can be opened from outside (link, notification, refreshed page) must not wait on data a guest can never load — that is an endless spinner. Wrap it: `export default withRequireAuth(Page)` for a route file, or `<RequireAuth>` around a layout's content. A guest (and the start-up wait, via `LoginPromptScreen`) gets the sign-in prompt; the wrapped screen's hooks do not run.
- Already gated this way: `/employer/*` except the tabs (`skip` on `useSegments()[1] === "(tabs)"`, since the tabs handle guests themselves), `/organizations/*`, `/places/*`, `/chat/*` (room, call, settings, find, new, join), bank accounts, shift history, change password, notification detail, verification (+ codes), report thread, application form. Screens that check `!auth` themselves with `LoginPromptScreen` (support, notifications list, availability, …) are unchanged. New login-only routes should use the wrapper.

### 4.15 Bộ Công Thương Compliance: Seller Commitment, Moderation, Policy Links (Nghị định 248/2026/NĐ-CP)
- **Seller commitment ("Cam kết của người đăng tin")** — `features/seller-terms/`. One full-screen `SellerTermsModal` (built on `ModalUI mode="fullscreen"`) is mounted once in `app/_layout.tsx`; open it only through `ensureSellerTerms()` (`seller-terms.store.ts`), which resolves `true` at once unless the session user's `sellerTermsAcceptedAt === null`. `undefined` (server without the field) never blocks. Every job-create path awaits it first: `job-create-view.tsx` (throws `SellerTermsDeclinedError` so the form keeps its edits), `job-ai-view.hook.ts` `create` (before places are saved) and Duplicate in `home-employer/components/job-card.tsx`. A new create path must call it too.
- **Read guarantee** (described in the government filing — change it only knowingly): the checkbox "Tôi đã đọc toàn bộ và cam kết tuân thủ" is disabled until the ScrollView has been scrolled to within 24px of its end (sticky once reached), or the whole text fits without scrolling (content height ≤ viewport + 24 on layout). "Đồng ý và tiếp tục" is disabled until ticked; it POSTs `SELLER_TERMS_URL` (`seller-terms.api.ts`, the one place the path lives), patches the user in the auth context **and** `useAuthStore` immediately, then the waiting action continues. "Để sau" / Android back resolves `false` and the action is dropped. State resets on close, not on open (an on-open reset could race the fits-on-screen check). The store opens it 350ms after the request so a just-closed popover/confirm Modal is gone first (iOS nested Modal rule, §4.8). Policy links inside it open with `openLink` (browser), never a WebView Modal.
- **Global 403s in `utils/api.ts` (`handleForbidden`)**: `{ error, message, expiresAt? }` (also reads `code` / `data.error`). `account-banned` on the current session → clears auth, toast, `onSessionExpired` (sign-out), any endpoint. `account-restricted` → error toast with `expiresAt` as `HH:mm dd/MM/yyyy` (or "no end date"). `seller-terms-required` → opens the commitment (no continuation; the employer retries). These responses skip the generic message toast and are recorded: `wasHandledGlobally(res)`; `okJson` in `job.api.ts` throws `HandledRefusalError` for them and callers stay quiet (`duplicateJob` returns `{ ok, handled }`). `applyToJobShift` leaves the cached shift alone when the apply came back without a status.
- **Moderation on the employer side**: `JobSchema` has `moderationStatus` (`ok|flagged|hidden`, optional, unknown → absent) and `moderationNote`, picked into the employer list/detail schemas. Card: a `CardFlag` (`ShieldAlert` warning for flagged, `EyeOff` danger + note for hidden; adds one `FLAG_CLEARANCE`). Edit screen: `features/job/components/moderation-banner.tsx` as the first `JobForm` child. After create / AI create / edit, `notifyIfFlagged()` (`features/job/job-moderation.ts`) shows an info toast when the saved job came back `flagged`.
- **Report a job**: `ReportModal` takes optional `jobId` (sent as `jobId` in `POST /report`, omitted when absent; `reportUser` stays the employer). Passed from `ActionPopover` and the worker job detail `EmployerHeader`. The endpoint is still `/report` (singular) on the backend.
- **Policy links**: URLs in `constants/policy-links.ts` (operating rules, complaint process, policy index, terms). Shown in Profile → Legal & Policies (both modes, signed out too) and in the Contact screen `LEGAL` array (labels now i18n, `screens.userProfile.*`). Strings: `sellerTerms.*`, `moderation.*` in `vi.json`/`en.json`.

### 4.16 Private Chat Profile Navigation
- A private `ChatRoomType` exposes the other participant as `otherUserId`. In chat settings, the read-only avatar/name row links to `/employers/${otherUserId}` so a worker can inspect the person behind the conversation; group chat headers remain group controls and must not use this link.

### 4.17 Chat Settings Notification Toggle
- In `chat-settings-view.tsx`, the entire message-notification row is the accessible switch target. The nested native `Switch` is display-only (`pointerEvents="none"`) so clicking the switch itself does not bubble into a double toggle; the row calls the existing `useSavedSwitch` handler.

### 4.18 Employer Profile Review Preview
- The employer profile (`views/employer-profile/employer-profile-view.tsx`) shows at most the first three reviews. The “Xem tất cả đánh giá” action remains the route to the complete review list; do not render the full collection inline on the profile.

### 4.19 Employer Profile Viewer History
- `myHistory` in the employer profile payload contains summary counts only. Render it as one compact pressable row; opening it uses the shared `BottomSheet` (bottom-docked on mobile, centered on desktop) and `useEmployerHistory` to load `GET /users/:userId/employer/history?page=N` with infinite scrolling. Do not restore the unbounded inline history list to the profile payload or page.

### 4.20 Employer Profile Job Posts Preview & Public Jobs List
- `JobPostsSection` on `EmployerProfileView` (`views/employer-profile/employer-profile-view.tsx`) shows at most the first 3 jobs (`jobPosts.slice(0, 3)`) with a "Xem tất cả công việc" (`seeAllJobs`) button that navigates to `/employers/${userId}/jobs` (`views/employer-profile/employer-jobs-view.tsx`).
- `EmployerJobsView` uses `useEmployerPublicJobs(userId)` (`POST /jobs/search` with `{ employerId: userId, showAllJobs: true }`) and renders the employer's public jobs with `JobSearchCard` (the same card component used in `HomeWorkerView`).
