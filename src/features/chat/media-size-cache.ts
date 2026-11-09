/**
 * Known pixel sizes of chat photos and videos, by the uri the message shows.
 *
 * A message carries only the file, not its size, so the list has to find the
 * size out before it can draw the bubble at the right shape. Kept for the life
 * of the app: reopening a conversation, or the same file in another one, draws
 * it at once instead of finding it out again. A photo just sent is known from
 * the picker before it has even uploaded.
 */
export type MediaSize = { width: number; height: number };

const sizes = new Map<string, MediaSize>();
const listeners = new Set<() => void>();

export function getMediaSize(uri: string | null | undefined) {
	return uri ? sizes.get(uri) : undefined;
}

export function setMediaSize(
	uri: string | null | undefined,
	size: MediaSize | null | undefined,
) {
	if (!uri || !size?.width || !size?.height || sizes.has(uri)) return;
	sizes.set(uri, { width: size.width, height: size.height });
	listeners.forEach((listener) => {
		listener();
	});
}

/** Called whenever a size is learned, so an open list can redraw. */
export function subscribeMediaSizes(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

/** The bubble's box for a file of this size: true shape, within the given bounds. */
export function fitMediaBox(
	size: MediaSize,
	maxWidth: number,
	maxHeight: number,
) {
	const ratio = size.width / size.height;
	let width = maxWidth;
	let height = width / ratio;
	if (height > maxHeight) {
		height = maxHeight;
		width = height * ratio;
	}
	return { width: Math.round(width), height: Math.round(height) };
}
