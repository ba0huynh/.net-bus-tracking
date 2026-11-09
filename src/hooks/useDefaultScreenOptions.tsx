import {
	type Href,
	type NativeStackNavigationOptions,
	router,
	usePathname,
} from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Platform, Pressable } from "react-native";
import {
	useViewModeStore,
	ViewModes,
} from "@/features/view-mode/view-mode.store";
import useResponsive from "@/hooks/responsive.hook";
import { useTheme } from "./contexts/theme.context";

/**
 * Computes the logical hierarchical parent route for any screen in the app.
 * In employer mode, back navigation must never pop the root stack into the worker feed.
 */
export function getSafeBackTarget(rawPathname?: string): string {
	const raw =
		rawPathname ||
		(typeof window !== "undefined"
			? window.location.pathname + window.location.search
			: "");
	const query = raw.includes("?") ? raw.split("?")[1] : "";
	const path = raw.split("?")[0].replace(/\/+$/, "");

	if (!path) return "/";

	// 1. Employer Jobs sub-routes
	const jobFormMatch = path.match(/^\/employer\/jobs\/([^/]+)\/form$/);
	if (jobFormMatch) {
		const jobId = jobFormMatch[1];
		return jobId === "new" || jobId === "draft"
			? "/employer/jobs/new"
			: `/employer/jobs/${jobId}`;
	}

	const jobShiftMatch = path.match(
		/^\/employer\/jobs\/([^/]+)\/(add-shifts|shifts)$/,
	);
	if (jobShiftMatch) {
		return "/employer";
	}

	const jobWorkerFieldsMatch = path.match(
		/^\/employer\/jobs\/([^/]+)\/worker-fields$/,
	);
	if (jobWorkerFieldsMatch) {
		return `/employer/jobs/${jobWorkerFieldsMatch[1]}`;
	}

	const jobWorkersMatch = path.match(/^\/employer\/jobs\/([^/]+)\/workers$/);
	if (jobWorkersMatch) {
		const jobId = jobWorkersMatch[1];
		if (query) {
			const searchParams = new URLSearchParams(query);
			const from = searchParams.get("from");
			if (from === "job_detail") {
				return `/employer/jobs/${jobId}`;
			}
			if (from === "job_card" || from === "home") {
				return "/employer";
			}
		}
		// If neither route, default to home employer view
		return "/employer";
	}

	const jobWorkerFieldNewMatch = path.match(
		/^\/employer\/jobs\/([^/]+)\/worker-fields\/new$/,
	);
	if (jobWorkerFieldNewMatch) {
		return `/employer/jobs/${jobWorkerFieldNewMatch[1]}/worker-fields`;
	}

	const jobWorkersPendingMatch = path.match(
		/^\/employer\/jobs\/([^/]+)\/workers\/pending$/,
	);
	if (jobWorkersPendingMatch) {
		return `/employer/jobs/${jobWorkersPendingMatch[1]}/workers`;
	}

	const jobWorkerHistoryMatch = path.match(
		/^\/employer\/jobs\/([^/]+)\/workers\/([^/]+)\/history$/,
	);
	if (jobWorkerHistoryMatch) {
		return `/employer/jobs/${jobWorkerHistoryMatch[1]}/workers/${jobWorkerHistoryMatch[2]}`;
	}

	const jobWorkerDetailMatch = path.match(
		/^\/employer\/jobs\/([^/]+)\/workers\/([^/]+)$/,
	);
	if (jobWorkerDetailMatch) {
		return `/employer/jobs/${jobWorkerDetailMatch[1]}/workers`;
	}

	if (path === "/employer/jobs/ai") {
		return "/employer/jobs/new";
	}

	if (
		path === "/employer/jobs/new" ||
		path.match(/^\/employer\/jobs\/[^/]+$/)
	) {
		return "/employer";
	}

	// 2. Employer Shifts sub-routes
	const shiftSubMatch = path.match(
		/^\/employer\/shifts\/([^/]+)\/(edit|slots|payments|pending)$/,
	);
	if (shiftSubMatch) {
		if (query) {
			const searchParams = new URLSearchParams(query);
			const from = searchParams.get("from");
			const qJobId = searchParams.get("jobId");
			if (from === "shift_list" && qJobId) {
				return `/employer/jobs/${qJobId}/shifts`;
			}
		}
		return `/employer/shifts/${shiftSubMatch[1]}`;
	}

	if (path.match(/^\/employer\/shifts\/[^/]+$/)) {
		if (query) {
			const searchParams = new URLSearchParams(query);
			const qJobId = searchParams.get("jobId");
			if (qJobId) {
				return `/employer/jobs/${qJobId}/shifts`;
			}
		}
		return "/employer";
	}

	// 3. Employer Groups
	if (
		path === "/employer/groups/new" ||
		path.match(/^\/employer\/groups\/[^/]+$/)
	) {
		return "/employer/groups";
	}
	if (path === "/employer/groups") {
		return "/employer";
	}

	// 4. Employer Places
	if (path === "/places/new" || path.match(/^\/places\/[^/]+$/)) {
		return "/employer/places";
	}
	if (path === "/employer/places") {
		return "/employer";
	}

	// 5. Employer Misc
	if (path === "/employer/hidden-workers") {
		if (query) {
			const searchParams = new URLSearchParams(query);
			const shiftId = searchParams.get("shiftId");
			if (shiftId) {
				return `/employer/shifts/${shiftId}`;
			}
		}
		return "/employer";
	}
	if (path.startsWith("/employer/pending-payments")) {
		return "/employer/activities";
	}

	// Any other employer route defaults to employer home
	if (path.startsWith("/employer/") || path === "/employer") {
		return "/employer";
	}

	// 6. Worker Routes
	if (path.startsWith("/employers/") || path === "/employers") {
		return "/";
	}
	const jobApplyMatch = path.match(/^\/job\/([^/]+)\/apply$/);
	if (jobApplyMatch) {
		return `/job/${jobApplyMatch[1]}`;
	}
	if (path.startsWith("/job/") || path.startsWith("/shifts/")) {
		return "/";
	}
	if (path === "/support/new" || path.match(/^\/support\/[^/]+$/)) {
		return "/support";
	}
	if (path.startsWith("/support")) {
		return "/";
	}
	if (path === "/bank-accounts/new") {
		return "/bank-accounts";
	}
	if (path.startsWith("/bank-accounts")) {
		return "/";
	}
	if (path.startsWith("/notifications/")) {
		return "/notifications";
	}
	if (path === "/notifications") {
		return "/";
	}
	if (path === "/verification-codes") {
		return "/verification";
	}

	// 7. Chat Routes
	if (
		path === "/chat/new" ||
		path === "/chat/find" ||
		path === "/chat/invite" ||
		path.startsWith("/chat/")
	) {
		const isEmployerMode =
			useViewModeStore.getState().mode === ViewModes.Employer;
		return isEmployerMode ? "/employer/chat" : "/chat";
	}

	return "/";
}

/**
 * Back, or hierarchical parent when there is nothing to go back to — or when
 * popping history would exit the employer portal into the worker tabs.
 */
export function goBackOrHome(currentPath?: string | unknown) {
	const pathname =
		typeof currentPath === "string"
			? currentPath
			: typeof window !== "undefined"
				? window.location.pathname
				: "";
	const isEmployer =
		pathname.startsWith("/employer/") ||
		pathname === "/employer" ||
		pathname.startsWith("/places");

	const target = getSafeBackTarget(pathname);

	// On Web or anywhere in employer mode:
	// A bare router.back() bubbles up through nested stacks (EmployerJobsStackLayout ->
	// EmployerLayout -> RootStack) all the way to (tabs) (worker home feed), or pops
	// arbitrary browser history that might be the worker feed.
	// For all employer routes, always navigate deterministically to the hierarchical parent.
	if (isEmployer) {
		router.replace(target as Href);
		return;
	}

	if (router.canGoBack()) {
		router.back();
	} else {
		router.replace(target as Href);
	}
}

export default function useDefaultScreenOptions(arg?: {
	onBack?: () => void;
}): NativeStackNavigationOptions {
	const { onBack } = arg || {};
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { isDesktop } = useResponsive();
	const pathname = usePathname();

	return {
		animation: "default",
		title: "",
		// On every platform. It used to be iOS only, which left Android and the
		// web with no way back on screen but the system gesture or browser button.
		headerShown: !isDesktop,
		// Android draws its own header white; match the screen in dark mode too.
		headerStyle: { backgroundColor: colors.background },
		headerLeft: () => (
			<Pressable
				onPress={() => (onBack ? onBack() : goBackOrHome(pathname))}
				hitSlop={{ top: 15, bottom: 15, left: 15, right: 150 }}
				accessibilityRole="button"
				accessibilityLabel={t("common.back")}
				// The web header puts the arrow flush against the window edge.
				style={Platform.OS === "web" ? { paddingHorizontal: 12 } : undefined}
			>
				<ChevronLeft color={colors.primary} />
			</Pressable>
		),
	};
}
