import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/auth.context";
import PlaceApi from "@/features/place/api/place.api";
import { removePlace, removePlaces } from "@/features/place/place.keys";
import { usePlaces } from "@/features/place/place.query";
import type { PlaceItemType } from "@/features/place/place.type";

export default function usePlaceListView() {
	const {
		state: { isLoading: isLoadingAuth },
		token,
	} = useAuth();
	const list = usePlaces();
	const places = list.data ?? [];
	// A read that failed counts as done: the empty screen with its add button
	// is more use than a spinner that never ends.
	const isLoading =
		isLoadingAuth || (!!token && list.data === undefined && !list.isError);
	// Deleting a place is destructive, so the row only asks for it and the
	// ConfirmModal in the view decides.
	const [deleteTarget, setDeleteTarget] = useState<PlaceItemType | null>(null);

	// Bulk selection state
	const [isSelectMode, setIsSelectMode] = useState(false);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
	const [isDeletingMany, setIsDeletingMany] = useState(false);

	// If the places list becomes empty, exit selection mode.
	useEffect(() => {
		if (places.length === 0 && isSelectMode) {
			setIsSelectMode(false);
			setSelectedIds(new Set());
		}
	}, [places.length, isSelectMode]);

	const isAllSelected =
		places.length > 0 && places.every((p) => selectedIds.has(p.id));

	const remove = useMutation({
		mutationFn: (placeId: string) =>
			PlaceApi.delete({ id: placeId, token: token! }),
		// Only once the server has agreed: a refusal leaves the place listed
		// and the question open.
		onSuccess: (_, placeId) => {
			removePlace(placeId);
			setDeleteTarget(null);
		},
	});

	function handleDelete() {
		if (!token || !deleteTarget) return;
		remove.mutate(deleteTarget.id);
	}
	function handleEdit(id: string) {
		router.push(`/places/${id}`);
	}
	function handleCreate() {
		router.push("/places/new");
	}

	function toggleSelectMode() {
		setIsSelectMode((prev) => {
			if (prev) setSelectedIds(new Set());
			return !prev;
		});
	}

	function enableSelectMode(initialId?: string) {
		setIsSelectMode(true);
		if (initialId) {
			setSelectedIds(new Set([initialId]));
		}
	}

	function disableSelectMode() {
		setIsSelectMode(false);
		setSelectedIds(new Set());
		setShowBulkDeleteConfirm(false);
	}

	function toggleSelect(id: string) {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	function toggleSelectAll() {
		if (isAllSelected) {
			setSelectedIds(new Set());
		} else {
			setSelectedIds(new Set(places.map((p) => p.id)));
		}
	}

	async function handleBulkDelete() {
		if (!token || selectedIds.size === 0) return;
		setIsDeletingMany(true);
		const ids = Array.from(selectedIds);
		try {
			const results = await Promise.allSettled(
				ids.map((id) => PlaceApi.delete({ id, token })),
			);
			const successfulIds = ids.filter(
				(_, idx) => results[idx].status === "fulfilled",
			);
			if (successfulIds.length > 0) {
				removePlaces(successfulIds);
			}
			setSelectedIds(new Set());
			setIsSelectMode(false);
			setShowBulkDeleteConfirm(false);
		} finally {
			setIsDeletingMany(false);
		}
	}

	return {
		places,
		isLoading,
		deleteTarget,
		isDeleting: remove.isPending,
		requestDelete: (place: PlaceItemType) => setDeleteTarget(place),
		cancelDelete: () => setDeleteTarget(null),
		handleDelete,
		handleEdit,
		handleCreate,

		// Bulk selection exports
		isSelectMode,
		selectedIds,
		isAllSelected,
		isDeletingMany,
		showBulkDeleteConfirm,
		setShowBulkDeleteConfirm,
		toggleSelectMode,
		enableSelectMode,
		disableSelectMode,
		toggleSelect,
		toggleSelectAll,
		handleBulkDelete,
	};
}
