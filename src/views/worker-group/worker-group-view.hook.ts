import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import useConfirm from "@/components/modals/use-confirm";
import { useAuth } from "@/features/auth/hooks/auth.context";
import WorkerGroupApi, {
	type WorkerGroupType,
} from "@/features/worker-group/worker-group.api";
import { updateWorkerGroups } from "@/features/worker-group/worker-group.keys";
import { useWorkerGroups } from "@/features/worker-group/worker-group.query";
import { useOrganizationStore } from "@/hooks/stores/employer/Organization";

export default function useWorkerGroupView() {
	const { t } = useTranslation();
	const { auth } = useAuth().state;
	const token = auth?.session.token;
	const { confirm, confirmElement } = useConfirm();

	// Which organization's groups these are. Personal (null) is not "all of
	// them" — it is the groups with no organization, the same way the job list
	// reads the selection.
	const organizationId = useOrganizationStore(
		(state) => state.selectedOrganization?.id ?? null,
	);

	// Keyed by the organization: switching makes the list on screen the wrong
	// one, and each has its own in the cache.
	const list = useWorkerGroups(organizationId);
	const [isRefreshing, setIsRefreshing] = useState(false);

	// Its own flag rather than the query's `isRefetching`: that is also true
	// for the re-read on coming back to the app, which should not pull the
	// spinner down by itself.
	async function handleRefresh() {
		if (!token) return;
		setIsRefreshing(true);
		try {
			await list.refetch();
		} finally {
			setIsRefreshing(false);
		}
	}

	const remove = useMutation({
		mutationFn: (groupId: string) =>
			WorkerGroupApi.remove({ groupId, token: token! }),
		// Only once the server has agreed: a refusal leaves the group listed.
		onSuccess: (_, groupId) =>
			updateWorkerGroups(organizationId, (groups) =>
				groups.filter((g) => g.id !== groupId),
			),
	});

	function handleDelete(group: WorkerGroupType) {
		if (!token) return;
		confirm({
			title: t("screens.groups.deleteTitle", { name: group.name }),
			description: t("screens.groups.deleteDescription"),
			cancelLabel: t("common.cancel"),
			confirmLabel: t("common.delete"),
			variant: "destructive",
			onConfirm: () => remove.mutate(group.id),
		});
	}

	return {
		token,
		groups: list.data ?? [],
		isLoading: list.isLoading,
		isRefreshing,
		handleRefresh,
		handleDelete,
		/** The delete question; the screen only has to place it. */
		confirmElement,
		// Screens rather than a sheet: the form has its own address now, so
		// both of these are plain navigation.
		openCreate: () => router.push("/employer/groups/new"),
		openEdit: (group: WorkerGroupType) =>
			router.push(`/employer/groups/${group.id}`),
	};
}
