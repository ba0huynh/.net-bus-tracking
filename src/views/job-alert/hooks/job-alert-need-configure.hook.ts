import dayjs from "dayjs";
import { useEffect } from "react";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useSchedules } from "@/features/availability/schedule.query";
import { useNotification } from "@/hooks/contexts/notification.context";
import { useJobAlert } from "../job-alert.query";
import { useJobAlertBannerStore } from "../job-alert-banner.store";
import { useNeedConfigureHintStore } from "../need-configure-hint.store";

/**
 * Whether the job alert still needs setting up: worked out from the alert and
 * the schedules once they have been read, the server's flag until then — so
 * saving the alert or adding a schedule moves the badge without asking again.
 *
 * The rule is the server's own: no alert at all, or one that leans on the
 * availability calendar while no window in it is still to come.
 */
function useNeedJobAlertConfigure() {
	const { data: jobAlert } = useJobAlert({ fetch: false });
	const { data: schedules } = useSchedules({ fetch: false });
	const hint = useNeedConfigureHintStore((state) => state.needConfigure);
	if (jobAlert === undefined) return hint;
	if (!jobAlert) return true;
	if (jobAlert.alwaysAvailable) return false;
	if (!schedules) return hint;
	const now = dayjs();
	return !schedules.some((schedule) => schedule.endTime.isAfter(now));
}

/**
 * Whether to nudge the worker to set up a job alert — the home banner and the
 * red dots on the profile tab and the alerts row all ask this.
 *
 * `useJobAlertNeedConfigure`, except never again once the banner was closed
 * or an alert was saved (removing it later does not bring the nudges back).
 * That flag is only read from storage when the answer would otherwise be yes.
 */
export function useJobAlertPrompt() {
	const {
		state: { auth },
	} = useAuth();
	const userId = auth?.user.id;
	const { needConfigure } = useJobAlertNeedConfigure();
	const hidden = useJobAlertBannerStore((state) =>
		state.userId === userId ? state.hidden : undefined,
	);
	useEffect(() => {
		if (needConfigure && userId) useJobAlertBannerStore.getState().load(userId);
	}, [needConfigure, userId]);
	// Unread yet counts as hidden: no flash before the flag says no.
	return { show: needConfigure && !!userId && hidden === false, userId };
}

export default function useJobAlertNeedConfigure() {
	const {
		state: { auth },
	} = useAuth();
	const needJobAlertConfigure = useNeedJobAlertConfigure();
	const { notificationIsDisabled } = useNotification();
	return {
		needConfigure: !!auth && (needJobAlertConfigure || notificationIsDisabled),
	};
}
