import type * as ImagePicker from "expo-image-picker";
import Toast from "react-native-toast-message";
import env from "@/../env";
import generateRandomId from "@/common/functions/generateRandomId";
import { getDeviceCurrentLocation } from "@/common/functions/getDeviceLocation";
import type { Coordinate } from "@/common/interfaces/Location";
import {
	AutoApplyStatusTypes,
	ShiftUserStatusTypes,
} from "@/common/types/entity.type";
import { updateWorkerJob } from "@/features/job/job-detail-worker.keys";
import ShiftApi from "@/features/shift/api/shift.api";
import i18n from "@/i18n";
import FileService from "@/services/File";
import api from "@/utils/api";
import { getMyShifts, refreshMyShifts, updateMyShifts } from "./my-shifts.keys";

/**
 * `acceptAutoApply` is the worker saying yes to a shift auto-apply signed them
 * up for, which stops the reminders. It does not change their place on the
 * shift — one still waiting for the employer keeps waiting.
 */
export type MyShiftAction =
	| "leave"
	| "confirm"
	| "acceptAutoApply"
	| "checkIn"
	| "checkOut";

/**
 * What a worker can do to a shift they are on, from its card.
 *
 * Each one patches the cached list with what the server's answer makes
 * certain, so the card changes at once, and re-reads it where the answer says
 * the list was out of date. The job detail screen keeps its own copy of the
 * job's shifts, so that is brought in step too.
 */
/**
 * Uploads a check-in/out's files under the worker's report folder, one after
 * another. Null when any of them fails, so nothing is sent pointing at a file
 * that is not in storage.
 */
async function uploadEntryMedia({
	shiftId,
	userId,
	token,
	medias,
}: {
	shiftId: string;
	userId?: string;
	token: string;
	medias?: { asset: ImagePicker.ImagePickerAsset; type: "photo" | "video" }[];
}) {
	const uploaded: { mediaKey: string; mediaType: "photo" | "video" }[] = [];
	if (!medias?.length || !userId) return uploaded;
	for (const item of medias) {
		const key = `shift-reports/${shiftId}/${userId}/${generateRandomId()}`;
		const res = await (item.type === "video"
			? FileService.uploadVideo({
					key,
					videoUri: item.asset.uri,
					mimeType: item.asset.mimeType,
					token,
				})
			: FileService.uploadImage({ key, image: item.asset, token })
		).catch(() => ({ ok: false }));
		if (!res.ok) return null;
		uploaded.push({ mediaKey: key, mediaType: item.type });
	}
	return uploaded;
}

export async function handleMyShift({
	shiftId,
	action,
	token,
	userId,
	reason,
	location,
	withoutLocation,
	medias,
	message,
}: {
	shiftId: string;
	action: MyShiftAction;
	token: string;
	userId?: string;
	/** Leaving only: why, for the employer's notification. */
	reason?: string;
	/** Check-in / check-out: optional pre-resolved coordinates; fetched from GPS if omitted. */
	location?: Coordinate;
	/** Check-in / check-out: the worker turned location off — send none, ask for none. */
	withoutLocation?: boolean;
	/** Check-in / check-out: the photos and videos to attach, any mix. */
	medias?: { asset: ImagePicker.ImagePickerAsset; type: "photo" | "video" }[];
	/** Check-in / check-out message/note */
	message?: string;
}) {
	const exist = getMyShifts()?.find((s) => s.id === shiftId);
	let status: "confirm" | "leave" | undefined;

	if (action === "acceptAutoApply") {
		const res = await api.fetch(
			`${env.API_URL}/shifts/${shiftId}/auto-apply/approve`,
			{
				method: "PUT",
				token,
			},
		);
		if (res.ok)
			updateMyShifts((shifts) =>
				shifts.map((shift) =>
					shift.id === shiftId
						? { ...shift, autoApplyStatus: AutoApplyStatusTypes.Approved }
						: shift,
				),
			);
		// A 404 means the list was out of date (they left, or applied by hand
		// since): re-read it rather than leave the card asking.
		else await refreshMyShifts();
		return;
	}

	if (action === "confirm") {
		await api.fetch(`${env.API_URL}/shifts/${shiftId}/confirm`, {
			method: "PATCH",
			token,
		});
		status = "confirm";
		updateMyShifts((shifts) =>
			shifts.map((shift) =>
				shift.id === shiftId
					? {
							...shift,
							status: ShiftUserStatusTypes.Confirmed,
							// The server takes confirming as accepting the auto-application too.
							autoApplyStatus: shift.autoApplyStatus
								? AutoApplyStatusTypes.Approved
								: shift.autoApplyStatus,
						}
					: shift,
			),
		);
	}
	if (action === "checkIn") {
		const loc = withoutLocation
			? undefined
			: (location ?? (await getDeviceCurrentLocation()));
		if (!loc && !withoutLocation) {
			Toast.show({
				type: "error",
				text1: i18n.t("components.shiftCard.locationRequired"),
			});
			return false;
		}

		const uploaded = await uploadEntryMedia({ shiftId, userId, token, medias });
		if (!uploaded) {
			Toast.show({
				type: "error",
				text1: i18n.t("components.shiftReport.failed"),
			});
			return false;
		}

		const res = await api.fetch(`${env.API_URL}/shifts/${shiftId}/check-in`, {
			method: "POST",
			token,
			body: {
				location: loc,
				message: message?.trim() || undefined,
				medias: uploaded.length > 0 ? uploaded : undefined,
			},
		});
		if (res.ok) {
			const now = new Date();
			updateMyShifts((shifts) =>
				shifts.map((shift) =>
					shift.id === shiftId ? { ...shift, checkedInAt: now } : shift,
				),
			);
			Toast.show({
				type: "success",
				text1: i18n.t("components.shiftCard.checkInSuccess"),
			});
			await refreshMyShifts();
			return true;
		}
		await refreshMyShifts();
		return false;
	}

	if (action === "checkOut") {
		const loc = withoutLocation
			? undefined
			: (location ?? (await getDeviceCurrentLocation()));
		if (!loc && !withoutLocation) {
			Toast.show({
				type: "error",
				text1: i18n.t("components.shiftCard.locationRequired"),
			});
			return false;
		}

		const uploaded = await uploadEntryMedia({ shiftId, userId, token, medias });
		if (!uploaded) {
			Toast.show({
				type: "error",
				text1: i18n.t("components.shiftReport.failed"),
			});
			return false;
		}

		const res = await api.fetch(`${env.API_URL}/shifts/${shiftId}/check-out`, {
			method: "POST",
			token,
			body: {
				location: loc,
				message: message?.trim() || undefined,
				medias: uploaded.length > 0 ? uploaded : undefined,
			},
		});
		if (res.ok) {
			const now = new Date();
			updateMyShifts((shifts) =>
				shifts.map((shift) =>
					shift.id === shiftId ? { ...shift, checkedOutAt: now } : shift,
				),
			);
			Toast.show({
				type: "success",
				text1: i18n.t("components.shiftCard.checkOutSuccess"),
			});
			await refreshMyShifts();
			return true;
		}
		await refreshMyShifts();
		return false;
	}

	if (action === "leave") {
		const res = await ShiftApi.leave({ token, shiftId, reason });

		if (res === "not-found") {
			// No membership row — this list is out of date rather than the request
			// being wrong, so re-read it instead of showing an error.
			await refreshMyShifts();
			return;
		}

		// Leaving is always immediate now; there is no request to wait on. It is
		// gone from `GET /shifts` too: that list only returns shifts the worker
		// is still on, so there is no "left" state to render.
		status = "leave";
		updateMyShifts((shifts) => shifts.filter((shift) => shift.id !== shiftId));
		Toast.show({
			type: "success",
			text1: i18n.t("components.shiftCard.leftShift"),
		});
	}

	if (exist)
		updateWorkerJob(exist.jobId, (j) => ({
			...j,
			shifts: j.shifts.map((s) => {
				if (s.id !== exist.id) return s;

				let userStatus = s.status;
				if (status === "confirm") {
					userStatus = "confirmed";
				} else if (status === "leave") {
					userStatus = null;
				}
				return { ...s, userStatus };
			}),
		}));
}
