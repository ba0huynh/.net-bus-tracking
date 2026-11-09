import {
	formatServiceSeconds,
	localInputToUtc,
	parseServiceTime,
	utcToLocalInput,
} from "@/common/format/time";
import type { FieldDef } from "./resources";

export type FormValues = Record<string, string | boolean>;

/** What the inputs show: every value as text (or a boolean for switches). */
export function toFormValues(
	fields: FieldDef[],
	item: Record<string, unknown> | null,
): FormValues {
	const values: FormValues = {};
	for (const f of fields) {
		const raw = item ? item[f.key] : f.initial;
		if (f.type === "boolean") {
			values[f.key] = Boolean(raw);
		} else if (raw === null || raw === undefined) {
			values[f.key] = "";
		} else if (f.type === "json") {
			values[f.key] = JSON.stringify(raw, null, 2);
		} else if (f.type === "datetime") {
			values[f.key] = utcToLocalInput(String(raw));
		} else if (f.type === "time") {
			values[f.key] = formatServiceSeconds(Number(raw));
		} else {
			values[f.key] = String(raw);
		}
	}
	return values;
}

function parse(
	f: FieldDef,
	text: string | boolean,
): { value?: unknown; error?: string } {
	if (f.type === "boolean") return { value: Boolean(text) };
	const s = String(text).trim();
	if (!s) {
		if (f.required) return { error: "required" };
		return { value: null };
	}
	switch (f.type) {
		case "number": {
			const n = Number(s.replace(",", "."));
			return Number.isFinite(n) ? { value: n } : { error: "number" };
		}
		case "json":
			try {
				return { value: JSON.parse(s) };
			} catch {
				return { error: "json" };
			}
		case "datetime": {
			const iso = localInputToUtc(s);
			return iso ? { value: iso } : { error: "datetime" };
		}
		case "time": {
			const seconds = parseServiceTime(s);
			return seconds === null ? { error: "time" } : { value: seconds };
		}
		case "date":
			return /^\d{4}-\d{2}-\d{2}$/.test(s) ? { value: s } : { error: "date" };
		case "color":
			return /^#[0-9a-f]{6}$/i.test(s)
				? { value: s.toUpperCase() }
				: { error: "color" };
		default:
			return { value: s };
	}
}

/**
 * The request body for a save. Creating sends every field; editing sends only
 * what changed (PATCH — "chỉ gửi trường cần đổi").
 */
export function fromFormValues(
	fields: FieldDef[],
	values: FormValues,
	item: Record<string, unknown> | null,
): { body: Record<string, unknown>; errors: Record<string, string> } {
	const body: Record<string, unknown> = {};
	const errors: Record<string, string> = {};
	const original = item ? toFormValues(fields, item) : null;

	for (const f of fields) {
		if (item && f.createOnly) continue;
		const result = parse(f, values[f.key]);
		if (result.error) {
			errors[f.key] = result.error;
			continue;
		}
		if (original && original[f.key] === values[f.key]) continue;
		// Optional ids left empty are left out rather than sent as null.
		if (!item && result.value === null) continue;
		body[f.key] = result.value;
	}
	return { body, errors };
}
