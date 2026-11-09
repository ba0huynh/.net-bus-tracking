export type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
// PartialBy<JobAlert, "minimumPaymentAmount" | "minimumPaymentHourly" | "radius">;

export type PartialExcept<T, K extends keyof T> = Partial<Omit<T, K>> &
	Required<Pick<T, K>>;

export type NoNulls<T> = {
	[K in keyof T]: NonNullable<T[K]>;
};
