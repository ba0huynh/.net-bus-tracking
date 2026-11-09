export default function getDiff<T extends { id: string }>(
	anchor: T[],
	changed: T[],
) {
	const anchorMap = new Map(anchor.map((i) => [i.id, i]));
	const changedIds = new Set(changed.map((i) => i.id));

	const added = changed.filter((i) => !anchorMap.has(i.id));
	const removed = anchor.filter((i) => !changedIds.has(i.id));
	const modified = changed.filter((i) => {
		const original = anchorMap.get(i.id);
		return (
			original !== undefined && JSON.stringify(original) !== JSON.stringify(i)
		);
	});

	return { added, removed, modified };
}
