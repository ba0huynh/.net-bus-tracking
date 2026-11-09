export function mergeArrays<T extends { id: string }>(
	array1: T[],
	array2: T[],
): T[] {
	const mergedMap = new Map(
		[...array1, ...array2].map((item) => [item.id, item]),
	);
	return Array.from(mergedMap.values());
}
