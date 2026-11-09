import dayjs from "dayjs";
import type { IsoDate, IsoDateTime, ServiceSeconds } from "@/api/types";

/** The API sends UTC; everything here is shown in the device's time zone. */

/** 28800 → "08:00". Values past 24h (after-midnight trips) wrap. */
export function formatServiceSeconds(seconds: ServiceSeconds) {
	const total = Math.max(0, Math.round(seconds));
	const h = Math.floor(total / 3600) % 24;
	const m = Math.floor((total % 3600) / 60);
	return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** "08:00" → 28800, or null when it is not a time. */
export function parseServiceTime(text: string): ServiceSeconds | null {
	const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
	if (!match) return null;
	const h = Number(match[1]);
	const m = Number(match[2]);
	if (h > 47 || m > 59) return null;
	return h * 3600 + m * 60;
}

export function formatTime(iso: IsoDateTime | null | undefined) {
	return iso ? dayjs(iso).format("HH:mm") : "—";
}

export function formatDateTime(iso: IsoDateTime | null | undefined) {
	return iso ? dayjs(iso).format("HH:mm DD/MM/YYYY") : "—";
}

export function formatDate(date: IsoDate | IsoDateTime | null | undefined) {
	return date ? dayjs(date).format("DD/MM/YYYY") : "—";
}

/** Whole minutes from now until the time (0 when it is now or past). */
export function minutesUntil(iso: IsoDateTime | null | undefined) {
	if (!iso) return null;
	return Math.max(0, Math.round(dayjs(iso).diff(dayjs(), "second") / 60));
}

export const todayIso = (): IsoDate => dayjs().format("YYYY-MM-DD");

export const shiftDate = (date: IsoDate, days: number): IsoDate =>
	dayjs(date).add(days, "day").format("YYYY-MM-DD");

/** "2026-11-09T08:00" (local) → UTC ISO; null when unreadable. */
export function localInputToUtc(text: string): IsoDateTime | null {
	const d = dayjs(text.trim().replace(" ", "T"));
	return d.isValid() ? d.toISOString() : null;
}

/** UTC ISO → "2026-11-09 08:00" for editing in a text field. */
export function utcToLocalInput(iso: IsoDateTime | null | undefined) {
	return iso ? dayjs(iso).format("YYYY-MM-DD HH:mm") : "";
}
