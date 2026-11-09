# AGENTS.md — Bus Tracking app

> Expo SDK 58 · React Native 0.88 · Expo Router · TanStack Query · Zustand · MapLibre · SignalR
> Type check: `npm run typecheck` (must be 0 errors) · Lint/format: `npm run check` (Biome)
> API contract: `Bus_Tracking_API_Documentation.md`

## Layout

```
src/
├── api/
│   ├── client.ts        # fetch wrapper: cookie session, CSRF, Idempotency-Key, problem+json → ApiError
│   ├── types.ts         # every request/response shape from the API doc
│   ├── endpoints/       # one object per API module (identityApi, networkApi, …)
│   ├── query-keys.ts    # all TanStack Query keys (qk.*)
│   ├── queries/         # hooks: public, passenger, driver, admin
│   └── mock/            # in-app mock backend (EXPO_PUBLIC_USE_MOCK_API=true)
├── app/                 # Expo Router routes — thin files that render a view
│   ├── (passenger)/     # tabs: map, routes, alerts, saved, account
│   ├── driver/(tabs)/   # tabs: current trip, assignments, history, incidents, account
│   ├── admin/(tabs)/    # tabs: dashboard, trips, manage, account (+ trip/[id], manage/[resource], reports)
│   └── route/ stop/ trip/  # shared detail screens
├── views/               # screen implementations by side (passenger/, driver/, admin/, shared/)
├── features/            # account-mode, auth, admin (resource table), driver GPS, realtime hub, query client
├── components/          # ui/ kit, map/, navigation/, transit/ widgets, layout/screen
└── i18n/locales/        # vi.json, en.json (one namespace)
```

## Rules

- **All server data goes through TanStack Query.** Add the endpoint to `api/endpoints`, its key to `qk`, a hook to `api/queries`. Mutations invalidate the keys they change; `meta.successMessage` gives a toast, errors toast automatically unless `meta.silentError`.
- **Zustand is for client state only** (account mode, GPS sharing) — never a copy of server data.
- **Writes that the doc marks with `Idempotency-Key`** take a key from `newIdempotencyKey()`; trip commands also send `expectedVersion` (the version the trip was read at).
- **PATCH sends only changed fields** — `features/admin/form-values.ts` does this for admin forms.
- **Account modes**: `features/account-mode`. A side is available when `/me` has the role or a matching permission (`features/auth/permissions.ts`). Driver/admin layouts are wrapped in `RequireMode`. Add a tab by adding an entry to `features/account-mode/navigation.ts` and the route file.
- **Admin resources** are table-driven: `features/admin/resources.ts` lists fields per resource; `views/admin/resource-list-view.tsx` + `resource-form.tsx` render any of them.
- **Map**: use `components/map/bus-map` (native) / `bus-map.web.tsx` (web) — same props. Draw with GeoJSON layers, not marker views. Style files live in `assets/maps/`.
- **Live data**: call `useRouteLiveUpdates(routeId)` / `useTripLiveUpdates(tripId)` on screens that show buses; REST polling stays on as a fallback.
- **No nested `<Modal>`** (iOS refuses the second one): `ui/select` opens inline; forms use `components/form-sheet`.
- **Strings**: never hardcode user-facing text; add to both `vi.json` and `en.json`.
- **Theme colours** are hex in `hooks/contexts/theme.context.tsx` (alpha is appended as `color + "22"` in places).
- **Desktop web** (≥768px): `DesktopShell` draws the sidebar once; tab bars hide themselves. Never add a sidebar to a screen.
