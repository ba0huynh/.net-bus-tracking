/**
 * The envelope the server wraps a response in: `data` is the payload, `message`
 * is text meant for the user and is empty when there is nothing to say.
 *
 * Callers only need `data` — utils/api already reads a non-empty top-level
 * `message` off every response and shows it as a toast.
 */
export type ApiResponse<T> = {
	data: T;
	message: string;
};
