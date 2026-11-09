import type { z } from "zod";
import { isDevelopment } from "./isDevelopment";

/**
 * Runs `data` through `schema`.
 *
 * Development parses strictly, so a server response that has drifted from its
 * schema fails loudly where someone will see it.
 *
 * A release build parses too — it used to hand the raw response straight
 * back, which skipped every coerce, default and transform: numeric columns
 * stayed strings, and a café rated 5, 5 and 4 averaged to 181.7. What it will
 * not do is crash a user over a mismatch; that falls back to the raw data, as
 * before, and is logged.
 */
export function parseData<T extends z.ZodTypeAny>(
	schema: T,
	data: unknown,
): z.infer<T> {
	if (isDevelopment()) return schema.parse(data);

	const result = schema.safeParse(data);
	if (result.success) return result.data;
	console.warn(
		"parseData: response does not match its schema",
		result.error.issues.slice(0, 3),
	);
	return data as z.infer<T>;
}
