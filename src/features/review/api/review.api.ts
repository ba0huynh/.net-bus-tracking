import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import api from "@/utils/api";
import {
	RATING_MAX,
	RATING_MIN,
	ReviewListTypes,
	ReviewSchema,
} from "../review.type";
import type ReviewApiTypes from "./review.api.type";

/**
 * The rating as a number. The column is numeric, which arrives as a string, and
 * parseData only runs the schema's coerce in development — a release build
 * would otherwise carry "5" into the averages and the review editor.
 */
function withNumericRating<T extends { rating: unknown }>(review: T): T {
	return { ...review, rating: Number(review.rating) };
}

/** Public: reviews about a user, or the ones they wrote. No auth, no paging. */
async function getList({
	userId,
	type = ReviewListTypes.Reviewers,
}: ReviewApiTypes["getList"]["payload"]) {
	const reviews = parseData(
		ReviewSchema.array(),
		await api.fetchJson(API_ROUTES.users.detail(userId).reviews, {
			method: "GET",
			params: { type },
		}),
	);
	return reviews.map(withNumericRating);
}

/**
 * Leaves or edits a review — the server upserts on the (reviewer, reviewee)
 * pair, so "leave" and "edit" are the same call.
 *
 * The arguments are checked here because the route answers a bad body with a
 * `500` carrying a raw Zod error rather than a `400`. The reviewer must also be
 * identity-verified; that gate belongs to the caller, which can read
 * `idVerificationStatus` off the session and disable the control instead of
 * failing. A `pending` reviewer is refused too — the server checks approval,
 * not submission.
 */
async function upsert({ token, ...body }: ReviewApiTypes["upsert"]["payload"]) {
	if (typeof body.rating !== "number" || Number.isNaN(body.rating)) {
		throw new Error("review rating must be a number");
	}
	if (body.rating < RATING_MIN || body.rating > RATING_MAX) {
		throw new Error(
			`review rating must be between ${RATING_MIN} and ${RATING_MAX}`,
		);
	}
	if (!body.revieweeId) throw new Error("review needs a revieweeId");

	return withNumericRating(
		parseData(
			ReviewSchema,
			await api.fetchJson(API_ROUTES.reviews, {
				method: "POST",
				token,
				body,
			}),
		),
	);
}

/**
 * Whether the signed-in user may review `userId`: only people who worked
 * together can, so the button is left out for everyone else rather than
 * refused on submit. Identity verification is not part of it — the caller
 * checks that off the session and offers to start it.
 */
async function getEligibility({
	token,
	userId,
}: ReviewApiTypes["getEligibility"]["payload"]) {
	const res = await api.fetchJson(API_ROUTES.reviewEligibility(userId), {
		method: "GET",
		token,
	});
	return Boolean((res as { canReview?: unknown } | null)?.canReview);
}

const ReviewApi = {
	getList,
	upsert,
	getEligibility,
} as const;
export default ReviewApi;
