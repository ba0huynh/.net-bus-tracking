import type { VisibilityType } from "@/common/types/entity.type";
import type { CategoryType } from "@/entities/category.entity";
import type {
	JobAiDraft,
	JobAiDraftPlace,
	JobAiDraftShift,
	JobAiSettings,
} from "./job-ai.type";

/**
 * Every edit the review screen can make to a draft, as a pure function from one
 * draft to the next. The screen's hook only calls these, so the rules — a
 * removed place also leaves the shifts that named it, a copied shift lands next
 * to its original — live in one place that needs no React to be exercised.
 */

const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) =>
	`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// --- Settings, visibility, categories. ---

export const withSettings = (
	d: JobAiDraft,
	key: keyof JobAiSettings,
	value: boolean,
): JobAiDraft => ({ ...d, settings: { ...d.settings, [key]: value } });

export const withVisibility = (
	d: JobAiDraft,
	visibility: VisibilityType,
): JobAiDraft => ({ ...d, visibility });

export const withCategories = (
	d: JobAiDraft,
	categories: CategoryType[],
): JobAiDraft => ({ ...d, categories });

// --- Job pictures: the draft names attachments, in order. ---

export const withImagesAdded = (d: JobAiDraft, ids: string[]): JobAiDraft => ({
	...d,
	imageAttachmentIds: [...d.imageAttachmentIds, ...ids],
});

export const withImageRemoved = (d: JobAiDraft, index: number): JobAiDraft => ({
	...d,
	imageAttachmentIds: d.imageAttachmentIds.filter((_, i) => i !== index),
});

/** A picture dragged to a new place; the first one is the job's main image. */
export const withImageMoved = (
	d: JobAiDraft,
	from: number,
	to: number,
): JobAiDraft => {
	const ids = [...d.imageAttachmentIds];
	if (from === to || !ids[from]) return d;
	const [moved] = ids.splice(from, 1);
	ids.splice(Math.min(Math.max(0, to), ids.length), 0, moved);
	return { ...d, imageAttachmentIds: ids };
};

// --- Places. ---

export const withPlaceUpdated = (
	d: JobAiDraft,
	id: string,
	patch: Partial<JobAiDraftPlace>,
): JobAiDraft => ({
	...d,
	places: d.places.map((p) => (p.id === id ? { ...p, ...patch } : p)),
});

export const withPlaceAdded = (
	d: JobAiDraft,
	place: JobAiDraftPlace,
): JobAiDraft => ({ ...d, places: [...d.places, place] });

/** A removed place also leaves the shifts that named it. */
export const withPlaceRemoved = (d: JobAiDraft, id: string): JobAiDraft => ({
	...d,
	places: d.places.filter((p) => p.id !== id),
	shifts: d.shifts.map((s) => ({
		...s,
		placeIds: s.placeIds.filter((placeId) => placeId !== id),
	})),
});

// --- Shifts. ---

export const withShiftUpdated = (
	d: JobAiDraft,
	id: string,
	patch: Partial<JobAiDraftShift>,
): JobAiDraft => ({
	...d,
	shifts: d.shifts.map((s) => (s.id === id ? { ...s, ...patch } : s)),
});

/** A new shift starts on the last one's day (else tomorrow), in office hours. */
export const withShiftAdded = (
	d: JobAiDraft,
	id: string,
	now: Date = new Date(),
): JobAiDraft => {
	const last = d.shifts[d.shifts.length - 1];
	const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
	return {
		...d,
		shifts: [
			...d.shifts,
			{
				id,
				date: last?.date ?? dayKey(tomorrow),
				startTime: "09:00",
				endTime: "17:00",
				paymentAmount: null,
				maxPaymentAmount: null,
				numberOfWorkers: null,
				notes: null,
				placeIds: [],
				recurrenceRule: null,
				approvalRequired: true,
				isUrgent: false,
			},
		],
	};
};

/** Most shifts differ only by their hours, so a copy is quicker than a new one. */
export const withShiftDuplicated = (
	d: JobAiDraft,
	id: string,
	copyId: string,
): JobAiDraft => {
	const index = d.shifts.findIndex((s) => s.id === id);
	const source = d.shifts[index];
	if (!source) return d;
	return {
		...d,
		shifts: [
			...d.shifts.slice(0, index + 1),
			{ ...source, id: copyId },
			...d.shifts.slice(index + 1),
		],
	};
};

export const withShiftRemoved = (d: JobAiDraft, id: string): JobAiDraft => ({
	...d,
	shifts: d.shifts.filter((s) => s.id !== id),
});
