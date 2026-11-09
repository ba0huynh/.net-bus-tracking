import { useState } from "react";
import { useTranslation } from "react-i18next";
import Toast from "react-native-toast-message";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useInit } from "@/features/init/init.context";
import JobApi from "@/features/job/api/job.api";
import {
	markEmployerJobRestored,
	markEmployerJobsPurged,
	refreshEmployerJobs,
	removeEmployerJob,
} from "@/features/job/employer-jobs.keys";
import { useEmployerJobs } from "@/features/job/employer-jobs.query";
import type { JobItemEmployerType } from "@/features/job/types/job-list-employer.type";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import { useOrganizationStore } from "@/hooks/stores/employer/Organization";

/** One array for "not read yet", so the list worked out from it stays put. */
const NO_JOBS: JobItemEmployerType[] = [];

export default function useHomeEmployerView() {
	const { t } = useTranslation();
	const {
		state: { auth },
	} = useAuth();
	const selectedOrganization = useOrganizationStore(
		(state) => state.selectedOrganization,
	);
	const { wasInit } = useInit();
	const [isRefreshing, setIsRefreshing] = useState(false);
	/**
	 * Keyed on the selected organization: the list is fetched *for* one
	 * organization, so switching shows that organization's own list — read if
	 * it has not been — rather than the previous one's jobs.
	 *
	 * Not asked for until init is done: init hands over this same list.
	 */
	const list = useEmployerJobs(
		selectedOrganization?.id ?? null,
		wasInit.employer,
	);
	/** The trash button: the list below switches to the deleted jobs. */
	const [showDeleted, setShowDeleted] = useState(false);
	const deletedList = useEmployerJobs(
		selectedOrganization?.id ?? null,
		showDeleted,
		true,
	);
	const jobs = showDeleted
		? (deletedList.data ?? NO_JOBS)
		: (list.data ?? NO_JOBS);
	/** The bin is still being read for the first time. */
	const isLoadingDeleted =
		showDeleted && deletedList.data === undefined && !deletedList.isError;
	// Loading only while there is nothing to show: a list saved from the last
	// launch is drawn straight away and refreshed behind it.
	const isLoading =
		list.data === undefined && (!wasInit.employer || !list.isError);

	// On every visit: this is a tab, so it stays mounted while workers apply
	// and shifts are added from other screens, and each card's marks would
	// otherwise be as old as the last time the app started.
	useRefetchOnFocus(refreshEmployerJobs);

	async function handleDelete(id: string) {
		if (!auth) return;
		await JobApi.delete({ id, token: auth.session.token });
		removeEmployerJob(id);
	}
	/** The job being brought back, so its button shows progress and is not hit twice. */
	const [restoringId, setRestoringId] = useState<string | null>(null);
	async function restoreJob(id: string) {
		if (!auth || restoringId) return;
		setRestoringId(id);
		try {
			if (await JobApi.restore({ id, token: auth.session.token })) {
				markEmployerJobRestored(id);
				Toast.show({
					type: "success",
					text1: t("screens.employerPostJob.deletedJobs.restored"),
				});
			} else {
				Toast.show({
					type: "error",
					text1: t("screens.employerPostJob.deletedJobs.restoreFailed"),
				});
			}
		} catch {
			Toast.show({
				type: "error",
				text1: t("screens.employerPostJob.deletedJobs.restoreFailed"),
			});
		} finally {
			setRestoringId(null);
		}
	}
	/** The job being deleted for good ("all" while the whole bin is), so buttons show progress. */
	const [purging, setPurging] = useState<string | null>(null);
	async function purgeJobs(id?: string) {
		if (!auth || purging) return;
		setPurging(id ?? "all");
		const failed = () =>
			Toast.show({
				type: "error",
				text1: t("screens.employerPostJob.deletedJobs.purgeFailed"),
			});
		try {
			const token = auth.session.token;
			const ok = id
				? await JobApi.purge({ id, token })
				: await JobApi.purgeAll({
						token,
						organizationId: selectedOrganization?.id ?? null,
					});
			if (ok) {
				markEmployerJobsPurged(id ? [id] : "all");
				Toast.show({
					type: "success",
					text1: t("screens.employerPostJob.deletedJobs.purged"),
				});
			} else failed();
		} catch {
			failed();
		} finally {
			setPurging(null);
		}
	}
	async function handleRefresh() {
		setIsRefreshing(true);
		try {
			if (auth) await (showDeleted ? deletedList.refetch() : list.refetch());
		} finally {
			setIsRefreshing(false);
		}
	}
	return {
		jobs,
		isLoading,
		handleDelete,
		handleRefresh,
		isRefreshing,
		showDeleted,
		toggleDeleted: () => setShowDeleted((shown) => !shown),
		isLoadingDeleted,
		restoreJob,
		restoringId,
		purgeJobs,
		purging,
	};
}
