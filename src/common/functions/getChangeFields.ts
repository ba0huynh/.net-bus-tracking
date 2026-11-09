function getChangedFields<T extends Record<string, any>>(
	original: T,
	updated: T,
): Partial<T> {
	const changed: Partial<T> = {};

	for (const key of Object.keys(updated) as (keyof T)[]) {
		if (updated[key] !== original[key]) {
			changed[key] = updated[key] as T[typeof key];
		}
	}

	return changed;
}
export default getChangedFields;
