import * as z from "zod";

/**
 * Reviews — see `docs/reviews.md`. One review per (reviewer, reviewee) pair:
 * posting again edits the existing one, so the pair is the identity and there
 * is no review id.
 */

const ReviewUserSchema = z.object({
	id: z.string(),
	name: z.string(),
	/**
	 * Straight from the database, unlike most of the API: it can be a full URL,
	 * a bare storage key, or null. The `Image` component resolves all three.
	 */
	image: z.string().nullable(),
});

export const ReviewSchema = z.object({
	/** Sent as a number, returned as a string — coerced so callers get a number. */
	rating: z.coerce.number(),
	comment: z.string().nullable(),
	reviewer: ReviewUserSchema,
	reviewee: ReviewUserSchema,
});

export type ReviewType = z.infer<typeof ReviewSchema>;

export const ReviewListTypes = {
	/** Reviews written about the user. */
	Reviewers: "reviewers",
	/** Reviews the user wrote about others. */
	Reviewees: "reviewees",
} as const;

export type ReviewListType =
	(typeof ReviewListTypes)[keyof typeof ReviewListTypes];

export const RATING_MIN = 1;
export const RATING_MAX = 5;

/**
 * Null rather than 0 for an unreviewed user — zero stars is a verdict, no
 * reviews is not.
 */
export function averageRating(reviews: ReviewType[]) {
	if (reviews.length === 0) return null;
	// Number() and not the schema's coerce: parseData only runs the schema in
	// development, so a release build hands over the column's numeric string —
	// and "0" + "5" + "4" + "5" averaged to 181.7.
	const total = reviews.reduce((sum, review) => sum + Number(review.rating), 0);
	return total / reviews.length;
}
