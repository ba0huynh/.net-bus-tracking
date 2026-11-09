import * as Application from "expo-application";
import * as Linking from "expo-linking";
import { useObserve } from "expo-observe";
import { router, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import {
	createContext,
	startTransition,
	useContext,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import Toast from "react-native-toast-message";
import { isDevelopment } from "@/common/functions/isDevelopment";
import { parseData } from "@/common/functions/parseData";
import { ConfirmModal } from "@/components/modals/Confirm";
import API_ROUTES from "@/constants/route";
import { useAdsStore } from "@/features/ads/ads.store";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { seedSchedules } from "@/features/availability/schedule.keys";
import { useCreditTopupStore } from "@/features/credit-topup/credit-topup.store";
import { useAppLinksStore } from "@/features/init/app-links.store";
import { useLocaleStore } from "@/features/locale/locale.store";
import { seedOrganizations } from "@/features/organization/organization.keys";
import {
	useViewModeStore,
	type ViewMode,
	ViewModes,
} from "@/features/view-mode/view-mode.store";
import storageHelper from "@/helpers/storage.helper";
import {
	OrgSchema,
	useOrganizationStore,
} from "@/hooks/stores/employer/Organization";
import api, { RequestTimeoutError } from "@/utils/api";
import useActivitiesViewStore from "@/views/activities/activities-view.store";
import { seedJobAlert } from "@/views/job-alert/job-alert.keys";
import { useNeedConfigureHintStore } from "@/views/job-alert/need-configure-hint.store";
import { seedEmployerJobs } from "../job/employer-jobs.keys";
import {
	FilterSchema,
	type FilterType,
	transformedFilter,
	useJobSearchStore,
} from "../job-search/search-job.store";
import { loadHomeCache, saveHomeCache } from "./home-cache";
import useInitHook from "./init.hook";
import InitSchema, {
	type InitContextValue,
	type InitType,
} from "./init.schema";

const storeKey = "auth_token";
const endPoint = API_ROUTES.init;

/**
 * Hard ceiling on the splash screen.
 *
 * The splash only waits on a storage read now, not on the network, so this is
 * only ever reached when start-up has gone wrong badly enough that even that
 * never reported back.
 */
const SPLASH_MAX_MS = 6000;

/**
 * Whether the app opened on its own root rather than on a particular page.
 *
 * Anything else is a deep link — a shared job, a notification tap, a copied
 * URL — and start-up must leave it alone.
 */
const isRootPath = (pathname: string) =>
	pathname === "/" || pathname === "" || pathname === "/index";

const AuthContext = createContext<InitContextValue | null>(null);

/**
 * A request that never answered, or never left the device — the connection,
 * not the server. Timeouts come from the fetch helper's own deadline; a
 * request that cannot go out at all is a TypeError from `fetch`.
 */
const isConnectionFailure = (error: unknown) =>
	error instanceof RequestTimeoutError ||
	(error instanceof TypeError && /fetch|network/i.test(error.message));

export function InitProvider({ children }: { children: React.ReactNode }) {
	const { i18n, t } = useTranslation();

	/**
	 * Says so when start-up failed for want of a connection — otherwise the app
	 * just opens empty, which reads as "there are no jobs" rather than "you are
	 * offline". Other failures stay quiet: there is nothing the user can do.
	 */
	const warnIfOffline = (error: unknown) => {
		if (!isConnectionFailure(error)) return;
		Toast.show({
			type: "error",
			text1: t("common.connectionTitle"),
			text2: t("common.connectionBody"),
		});
	};
	const { init: initAuth, onSigninSuccess } = useAuth();
	const [wasInit, setWasInit] = useState({
		employer: false,
		worker: false,
		full: false,
	});
	const { markInteractive } = useObserve();
	const [pendingUpdate, setPendingUpdate] =
		useState<InitType["init"]["app"]>(null);

	const { isVersionBelow, handleCategory } = useInitHook();
	// Read inside handleInit, which is not a hook and runs after mount, so it
	// cannot call usePathname itself.
	const pathname = usePathname();
	const pathnameRef = useRef(pathname);
	pathnameRef.current = pathname;
	const [initSettled, setInitSettled] = useState(false);
	/**
	 * The splash lifts once the view is known and the app is on the right home
	 * screen — not after the init request. A loading state reads as a slow
	 * connection; a splash that never lifts reads as a broken app. The request
	 * then loads behind each home screen's own loading state.
	 */
	const [viewSettled, setViewSettled] = useState(false);
	const handleMarkInteractive = useEffectEvent(() => {
		if (!isDevelopment()) markInteractive();
	});
	/**
	 * Returns true when this build is below the required version. Called on the
	 * raw response, before it is parsed or written to any store: a build that
	 * must update may not understand the new payload, and rendering it is what
	 * crashes. The app tree is also unmounted while the update popup is up.
	 */
	const checkAppVersion = (app: InitType["init"]["app"]): boolean => {
		if (!app || isDevelopment() || Platform.OS === "web") return false;
		const currentVersion = Application.nativeApplicationVersion;
		if (currentVersion && isVersionBelow(currentVersion, app.version)) {
			setPendingUpdate(app);
			return true;
		}
		return false;
	};

	const handleInitWorker = async (
		token?: string | null,
		filterInit?: FilterType | null,
	) => {
		try {
			// Read from storage only when the caller did not: null means "read and
			// nothing saved", and reading again would just find nothing again.
			const filters =
				(filterInit === undefined
					? parseData(
							FilterSchema.nullable(),
							await storageHelper.getParse("filter"),
						)
					: filterInit) ?? undefined;
			const transformed = transformedFilter(filters);
			const raw = await api.fetchJson(`${endPoint.route}`, {
				method: "POST",
				body: { search: transformed },
				token,
			});
			// Before parsing or storing anything: see `checkAppVersion`.
			if (checkAppVersion((raw as { app?: InitType["init"]["app"] })?.app))
				return;

			const {
				auth: authData,
				categories,
				jobAlert,
				schedules,
				search,
				app,
				jobAlertNeedConfigure,
				webAppUrl,
				websiteUrl,
				appDownloadUrl,
				downloadPrompt,
				creditTopup,
				supportEmail,
				supportHotline,
				urgentShiftWindowHours,
				defaultImages,
			} = parseData(InitSchema.init, raw);
			useCreditTopupStore.setState({ creditTopup: creditTopup ?? null });
			useAppLinksStore.setState({
				webAppUrl: webAppUrl ?? null,
				websiteUrl: websiteUrl ?? null,
				appDownloadUrl: appDownloadUrl ?? null,
				downloadPrompt: downloadPrompt ?? null,
				supportEmail: supportEmail ?? null,
				supportHotline: supportHotline ?? null,
				urgentShiftWindowHours: urgentShiftWindowHours ?? 24,
				defaultAvatarUrl: defaultImages?.avatar ?? null,
			});
			// For the next launch to draw at once. The raw payload, re-parsed on
			// the way back in, so a schema change just discards an old copy.
			saveHomeCache(
				"worker",
				token,
				JSON.stringify(transformed),
				(raw as { search?: unknown }).search,
			);
			startTransition(() => {
				useJobSearchStore.setState((state) => ({
					jobSearch: search,
					isLoading: false,
					filters: filters ?? state.filters,
				}));
				initAuth(authData, token ?? null);
				setWasInit((prev) => ({ ...prev, worker: true, full: true }));
				setTimeout(() => {
					// Into the cache, so the job alert and availability screens open
					// without asking again.
					seedJobAlert(jobAlert);
					seedSchedules(schedules);
					useNeedConfigureHintStore.setState({
						needConfigure: jobAlertNeedConfigure,
					});
					handleCategory(categories);
				}, 500);
			});
		} catch (error) {
			// The spinner has to stop either way. `isLoading` is only ever cleared in
			// the success path above, so anything that threw here — a network failure,
			// or a response the schema rejects, which `parseData` does throw on in
			// development — left the job feed loading forever with nothing said.
			console.warn("[init] worker init failed:", error);
			warnIfOffline(error);
			useJobSearchStore.setState({ isLoading: false });
			setWasInit((prev) => ({ ...prev, worker: true, full: true }));
		}
	};
	const handleOnSigninSuccess = useEffectEvent(() => {
		return onSigninSuccess((auth) => {
			startTransition(() => {
				setWasInit({ employer: false, full: false, worker: false });
				useJobSearchStore.setState({ isLoading: true });
				handleInit();
			});
		});
	});
	useEffect(() => {
		const unsubscribe = handleOnSigninSuccess();
		return unsubscribe; // cleanup on unmount
	}, []);
	useEffect(() => {
		handleMarkInteractive();
	}, []);

	// From an effect, not from handleInit itself: this runs after the commit, so
	// whatever replaces the splash — a loaded view or the chooser — is already
	// painted. Fired on the settled flag even when an init request threw, since a
	// splash that never lifts leaves the app looking hung.
	//
	// Two frames later rather than at once: the init results land partly in a
	// transition and lists and images lay out a frame after the commit, so
	// lifting the splash immediately faded it into a half-drawn screen.
	useEffect(() => {
		if (!viewSettled) return;
		let inner = 0;
		const outer = requestAnimationFrame(() => {
			inner = requestAnimationFrame(() => {
				SplashScreen.hideAsync().catch(() => {});
			});
		});
		return () => {
			cancelAnimationFrame(outer);
			cancelAnimationFrame(inner);
		};
	}, [viewSettled]);

	/**
	 * Last resort: lift the splash even if start-up never reports back.
	 *
	 * The effect above is the normal path and fires as soon as init settles.
	 * This one exists because a splash that never lifts is the single worst
	 * failure the app can have — it looks exactly like a crash, with no way for
	 * the user to do anything about it — and no amount of care upstream can
	 * promise that a `finally` is always reached. Whatever is behind the splash
	 * can show an empty state or an error; the splash itself cannot.
	 */
	useEffect(() => {
		const timer = setTimeout(() => {
			SplashScreen.hideAsync().catch(() => {});
		}, SPLASH_MAX_MS);
		return () => clearTimeout(timer);
	}, []);

	// After init settles, not before: the UMP consent form is a full-screen
	// prompt, and putting it in front of a splash the user is still waiting on
	// reads as the app hanging. It is a no-op on platforms with no app ID.
	useEffect(() => {
		if (!initSettled) return;
		useAdsStore.getState().initialize();
	}, [initSettled]);

	const handleOpenStore = () => {
		if (!pendingUpdate) return;
		Linking.openURL(
			(Platform.OS === "ios" ? pendingUpdate.ios : pendingUpdate.android) +
				i18n.language,
		);
	};

	const handleInitEmployer = async ({
		organizationId: organIdInit,
		token,
		organizationWasInit = false,
	}: {
		token?: string | null;
		organizationId?: string | null;
		organizationWasInit?: boolean;
	}) => {
		const organizationId =
			(organIdInit ?? organizationWasInit)
				? organIdInit
				: (parseData(
						OrgSchema.element.nullable(),
						await storageHelper.getParse("selectedOrganization"),
					)?.id ?? undefined);

		const rawResponse = await api.fetchJson(`${endPoint.employer}`, {
			method: "POST",
			body: { organizationId },
			token,
		});

		// Before parsing or storing anything: see `checkAppVersion`.
		if (checkAppVersion((rawResponse as { app?: InitType["init"]["app"] })?.app))
			return;

		const {
			auth: authData,
			jobs,
			categories,
			organizations,
			hasPendingWorkers,
			hasDueShifts,
			hasPendingPayments,
			pendingInvitations,
			app,
			webAppUrl,
			websiteUrl,
			appDownloadUrl,
			downloadPrompt,
			creditTopup,
			supportEmail,
			supportHotline,
			urgentShiftWindowHours,
			defaultImages,
		} = parseData(InitSchema.employer, rawResponse);
		useCreditTopupStore.setState({ creditTopup: creditTopup ?? null });
		useAppLinksStore.setState({
			webAppUrl: webAppUrl ?? null,
			websiteUrl: websiteUrl ?? null,
			appDownloadUrl: appDownloadUrl ?? null,
			downloadPrompt: downloadPrompt ?? null,
			supportEmail: supportEmail ?? null,
			supportHotline: supportHotline ?? null,
			urgentShiftWindowHours: urgentShiftWindowHours ?? 24,
			defaultAvatarUrl: defaultImages?.avatar ?? null,
		});

		startTransition(() => {
			// Into the cache under the organization they were read for, so the
			// home screen opens on them without asking again.
			seedEmployerJobs(organizationId ?? null, jobs);
			// For the next launch to draw at once (see home-cache).
			saveHomeCache(
				"employer",
				token,
				organizationId ?? "personal",
				(rawResponse as { jobs?: unknown }).jobs,
			);
			// Into the cache, so the switcher and the organizations screen open
			// without asking for the list a second time.
			seedOrganizations(organizations);
			useOrganizationStore.setState({
				pendingInvitations,
				selectedOrganization: organizations.find(
					(o) => o.id === organizationId,
				),
			});
			useActivitiesViewStore.setState({
				hasPendingWorkersAlert: hasPendingWorkers,
				hasDueShiftsAlert: hasDueShifts,
				hasPendingPaymentAlert: hasPendingPayments,
			});
			initAuth(authData, token ?? null);
			setWasInit((prev) => ({ ...prev, employer: true, full: true }));
			setTimeout(() => {
				handleCategory(categories);
			}, 500);
		});
	};
	/**
	 * The session token lives in storage, not in auth state: on a first run auth
	 * is only populated *by* these calls, so anything gated on it would never
	 * fire. Reading storage here is what lets the chooser start a fresh install.
	 */
	const handleInitForMode = async (mode: ViewMode) => {
		// All three reads at once: the awaits used to sit inside the array, which
		// ran the last two one after the other.
		const [token, rawFilter, rawOrganization] = await Promise.all([
			storageHelper.get(storeKey),
			storageHelper.getParse("filter"),
			storageHelper.getParse("selectedOrganization"),
		]);
		const filter = parseData(FilterSchema.nullable(), rawFilter);
		const organization = parseData(
			OrgSchema.element.nullable(),
			rawOrganization,
		);

		// Draw the last launch's home screen now; the request below replaces it.
		// Anything that does not parse against today's schema is just skipped.
		if (mode === ViewModes.Employer) {
			const cached = InitSchema.employer.shape.jobs.safeParse(
				await loadHomeCache("employer", token, organization?.id ?? "personal"),
			);
			if (cached.success) {
				if (organization)
					useOrganizationStore.setState({ selectedOrganization: organization });
				seedEmployerJobs(organization?.id ?? null, cached.data);
			}
		} else {
			const cached = InitSchema.init.shape.search.safeParse(
				await loadHomeCache(
					"worker",
					token,
					JSON.stringify(transformedFilter(filter ?? undefined)),
				),
			);
			if (cached.success && cached.data.length > 0) {
				useJobSearchStore.setState({ jobSearch: cached.data });
			}
		}

		if (mode === ViewModes.Employer) {
			await handleInitEmployer({
				token,
				organizationId: organization?.id,
				organizationWasInit: true,
			});
			return;
		}
		// No token guard: signed-out workers still get the public job search.
		await handleInitWorker(token, filter);
	};

	const handleInit = useEffectEvent(async () => {
		// Everything is inside the try, including the two reads that used to sit
		// above it. They touch storage, and if either threw, `setInitSettled` was
		// never reached — the splash then stayed up for the rest of the launch,
		// which is indistinguishable from the app having frozen.
		try {
			// Ahead of the first request, so init itself is already localised. The
			// store reads synchronously; this only picks up settings the user changed
			// while the app was backgrounded.
			useLocaleStore.getState().refresh();

			const view = await useViewModeStore.getState().load();

			// Only when the app opened on its own root. Sending an employer to their
			// home view is right for a plain launch and wrong for a deep link: the
			// link IS the request, and replacing it dropped the user on the home
			// screen every time they opened a copied URL.
			if (view === ViewModes.Employer && isRootPath(pathnameRef.current)) {
				if (router.canDismiss()) router.dismissAll();
				router.replace("/employer");
			}
			// On the right screen now: lift the splash, and let init load behind it.
			setViewSettled(true);
			// No stored view means a first run: the chooser takes over and runs
			// whichever init the user picks, so nothing is fetched here.
			if (view) await handleInitForMode(view);
		} catch (error) {
			// Starting up half-configured beats not starting up at all: the feed can
			// show its own empty state, a splash that never lifts can show nothing.
			console.warn("[init] start-up failed:", error);
			warnIfOffline(error);
		} finally {
			setViewSettled(true);
			setInitSettled(true);
		}
	});

	useEffect(() => {
		(async () => {
			await handleInit();
		})();
	}, []);

	return (
		<AuthContext.Provider
			value={{
				wasInit,
				handleInitEmployer,
				handleInitWorker,
				handleInitForMode,
			}}
		>
			{/* Unmounted while a required update is pending: an outdated build may
			    not understand the new payloads, and rendering them is what crashes. */}
			{pendingUpdate ? null : children}

			<ConfirmModal
				visible={!!pendingUpdate}
				title={t("update.title")}
				description={t("update.description")}
				confirmLabel={t("update.confirm")}
				hideCancel
				onConfirm={handleOpenStore}
			/>
		</AuthContext.Provider>
	);
}

export function useInit(): InitContextValue {
	const ctx = useContext(AuthContext);
	if (!ctx) {
		throw new Error("useInit must be used inside <InitProvider>");
	}
	return ctx;
}
