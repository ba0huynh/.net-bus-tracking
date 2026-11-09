import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useForm, useSelector } from "@tanstack/react-form";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { workerProfileEmployerKeys } from "@/features/job/worker-profile-employer.query";
import { queryClient } from "@/features/query/query-client";
import WorkerGroupApi from "@/features/worker-group/worker-group.api";
import { updateWorkerGroups } from "@/features/worker-group/worker-group.keys";
import { useWorkerGroups } from "@/features/worker-group/worker-group.query";
import { useOrganizationStore } from "@/hooks/stores/employer/Organization";

/**
 * The group form, for creating one or editing an existing one.
 *
 * `groupId` picks which: absent creates, present edits. One hook for both,
 * because the two differ only in which request runs at the end — the fields
 * and the validation are the same, and a second copy would drift.
 */
export default function useWorkerGroupFormView(groupId?: string) {
	const { token } = useAuth();
	const organizationId = useOrganizationStore(
		(state) => state.selectedOrganization?.id ?? null,
	);
	// The list is normally already in hand, since this screen is reached from
	// it — but a deep link or a reload arrives with nothing, and the fields have
	// to fill in once it is read. Keyed by the organization, so the list of
	// another one is never mistaken for this one's.
	const list = useWorkerGroups(organizationId);
	const wasLoaded = list.data !== undefined;

	const editTarget = groupId
		? list.data?.find((group) => group.id === groupId)
		: undefined;

	const [isSaving, setIsSaving] = useState(false);
	const [hasFailed, setHasFailed] = useState(false);

	const formInstance = useForm({
		defaultValues: {
			name: editTarget?.name ?? "",
			isAutoVerified: editTarget?.isAutoVerified ?? false,
		},
	});

	const formValues = useSelector(formInstance.store, (s) => s.values);
	const name = formValues.name;
	const isAutoVerified = formValues.isAutoVerified;

	const setName = (val: string) => {
		formInstance.setFieldValue("name", val);
		if (hasFailed) setHasFailed(false);
	};

	const setIsAutoVerified = (val: boolean) => {
		formInstance.setFieldValue("isAutoVerified", val);
	};

	useEffect(() => {
		if (!editTarget) return;
		formInstance.setFieldValue("name", editTarget.name);
		formInstance.setFieldValue("isAutoVerified", editTarget.isAutoVerified);
		// Keyed on the values, not the object: a re-read hands back new objects,
		// and depending on the object would reset the fields under the user
		// mid-edit.
	}, [editTarget?.name, editTarget?.isAutoVerified]);

	const isEditing = Boolean(groupId);
	/** Editing a group that is not in the loaded list — a stale link. */
	const isMissing = isEditing && wasLoaded && !editTarget;
	const isValid = name.trim().length > 0;

	async function submit() {
		if (!token || !isValid || isSaving) return;
		setIsSaving(true);
		setHasFailed(false);
		try {
			// The list is changed with what was saved, so the groups screen
			// underneath shows it the moment this one closes.
			if (groupId) {
				await WorkerGroupApi.update({
					groupId,
					name: name.trim(),
					isAutoVerified,
					token,
				});
				updateWorkerGroups(organizationId, (groups) =>
					groups.map((g) =>
						g.id === groupId ? { ...g, name: name.trim(), isAutoVerified } : g,
					),
				);
			} else {
				// Into whichever organization is selected — any member may, and a
				// personal group is one made with none selected.
				const created = await WorkerGroupApi.create({
					name: name.trim(),
					isAutoVerified,
					token,
					organizationId,
				});
				updateWorkerGroups(organizationId, (groups) => [...groups, created]);
			}
			// A worker profile lists the groups it can add them to — one opened
			// underneath ("Create group" from its sheet) reads them again on return.
			void queryClient.invalidateQueries({
				queryKey: workerProfileEmployerKeys.all,
			});
			router.back();
		} catch {
			// Kept on the screen with what they typed: navigating away on a failed
			// save would lose the group and say nothing about why.
			setHasFailed(true);
		} finally {
			setIsSaving(false);
		}
	}

	return {
		formInstance,
		isSignedIn: Boolean(token),
		isEditing,
		isMissing,
		isLoading: isEditing && !wasLoaded,
		name,
		setName,
		isAutoVerified,
		setIsAutoVerified,
		isValid,
		isSaving,
		hasFailed,
		submit,
		cancel: () => router.back(),
	};
}
