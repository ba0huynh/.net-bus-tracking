import type {
	IdSubmissionStatusType,
	IdVerificationStatusType,
} from "@/common/types/entity.type";
import API_ROUTES from "@/constants/route";
import { useAppLinksStore } from "@/features/init/app-links.store";
import api from "@/utils/api";

const VERIFICATION_URL = API_ROUTES.verification;

/**
 * The only MIME types the upload permits are signed for. Anything else is a
 * `400 Invalid file type` from step 1 — a client bug, never shown to the user.
 *
 * iOS can hand back `image/heic` from the picker, which is not on the list, so
 * every image type is clamped rather than passed through.
 */
export const ALLOWED_IMAGE_MIME = [
	"image/jpeg",
	"image/png",
	"image/webp",
] as const;
export const VIDEO_MIME = "video/mp4";

/** Falls back to JPEG for anything unrecognised, including HEIC. */
export function toAllowedImageMime(mimeType?: string | null) {
	return ALLOWED_IMAGE_MIME.includes(
		mimeType as (typeof ALLOWED_IMAGE_MIME)[number],
	)
		? (mimeType as string)
		: "image/jpeg";
}

/** Returned by `POST /verification/submitted` when a file never arrived. */
export const VerificationErrorCodes = {
	FilesMissing: "files-missing",
} as const;

type UploadPermitPayload = {
	front: string;
	back: string;
	video: string;
};

type UploadPermit = {
	frontUrl: string;
	backUrl: string;
	videoUrl: string;
};

type SubmittedResponse = {
	idVerificationStatus?: IdVerificationStatusType;
	/** Where this submission now stands — `pending`. */
	idSubmissionStatus?: IdSubmissionStatusType;
	error?: string;
	message?: string;
};

type CodeResponse = {
	code?: string;
	expiresInMinutes?: number;
	/** Whether this code also shows the ID card to whoever enters it. */
	includeIdCard?: boolean;
	error?: string;
	message?: string;
};

/**
 * Step 1: permission to upload. Send the MIME types, not the files.
 *
 * Records nothing — a user who opens the screen and backs out has not
 * submitted. The URLs last an hour and take one PUT each.
 */
async function requestUpload(body: UploadPermitPayload) {
	return await api.fetchJson<UploadPermit>(VERIFICATION_URL.submit.route, {
		method: "POST",
		body,
		requiresAuth: true,
	});
}

/**
 * Step 3: the call that makes a submission real — sets `pending`, records it
 * for review and alerts the reviewers.
 *
 * The server checks storage first, so this cannot mark a submission complete
 * that is not. Idempotent, and safe to retry after `files-missing`.
 *
 * `challenges` are the liveness prompts as the user saw them, in order; they
 * are passed through verbatim so a reviewer can check the video against them.
 */
async function confirmSubmission(challenges: string[]) {
	return await api.fetchJson<SubmittedResponse>(VERIFICATION_URL.submitted, {
		method: "POST",
		// Capped as the server does: at most 10, at most 100 characters each.
		body: { challenges: challenges.slice(0, 10).map((c) => c.slice(0, 100)) },
		requiresAuth: true,
		silentMessage: true,
	});
}

/** Where this account's verification stands now, straight from the server. */
async function getStatus() {
	return await api.fetchJson<SubmittedResponse & { isIdVerified?: boolean }>(
		VERIFICATION_URL.status,
		{ method: "GET", requiresAuth: true, silentMessage: true },
	);
}

/**
 * Takes back a submission still waiting for review: the unreviewed photos and
 * video are deleted and the account goes back to how it stood before. Not the
 * same as deleting verification data.
 */
async function withdrawSubmission() {
	return await api.fetchJson<SubmittedResponse>(VERIFICATION_URL.submission, {
		method: "DELETE",
		requiresAuth: true,
		silentMessage: true,
	});
}

/**
 * A short code someone else types into the public site to see who this account
 * belongs to. Minting a fresh one is free and unlimited.
 *
 * `includeIdCard` makes this one code show both sides of the ID card too —
 * the owner's choice, code by code, and off unless they ask.
 * `expiresInMinutes` is how long it lives: 1–60, the server's 5 when left out.
 */
async function requestCode({
	includeIdCard = false,
	expiresInMinutes,
}: {
	includeIdCard?: boolean;
	expiresInMinutes?: number;
} = {}) {
	return await api.fetchJson<CodeResponse>(VERIFICATION_URL.code, {
		method: "POST",
		requiresAuth: true,
		silentMessage: true,
		body: { includeIdCard, expiresInMinutes },
	});
}

/** One code the user has handed out, as listed on the codes page. */
export type VerificationCodeItem = {
	id: string;
	code: string;
	includeIdCard: boolean;
	createdAt: string;
	expiresAt: string;
	/** Set once taken back. */
	revokedAt: string | null;
	/** How many times someone looked it up, and when last. */
	viewCount: number;
	lastViewedAt: string | null;
};

/** Every code the user has out — live, taken back, or recently expired. */
async function listCodes() {
	const res = await api.fetchJson<VerificationCodeItem[]>(
		VERIFICATION_URL.codes,
		{
			method: "GET",
			requiresAuth: true,
		},
	);
	return Array.isArray(res) ? res : [];
}

/** Takes one code back: it stops working at once. */
async function revokeCode(id: string) {
	return await api.fetchJson<{ ok?: boolean }>(
		VERIFICATION_URL.codeDetail(id),
		{
			method: "DELETE",
			requiresAuth: true,
		},
	);
}

/** Takes back every live code. */
async function revokeAllCodes() {
	return await api.fetchJson<{ revoked?: number }>(VERIFICATION_URL.codes, {
		method: "DELETE",
		requiresAuth: true,
	});
}

/** The code's own link: the check page with the code filled in. */
export function verificationCodeUrl(code: string) {
	return `${verificationPageUrl()}?code=${encodeURIComponent(code)}`;
}

/** Where someone enters the code: the public site's check page. */
export function verificationPageUrl() {
	const base = (
		useAppLinksStore.getState().websiteUrl || "https://jobfling.com"
	).replace(/\/+$/, "");
	return `${base}/xac-minh`;
}

type DocumentsResponse = {
	/** Null when that side is not in storage. */
	front: string | null;
	back: string | null;
	/** The photos the account is verified on; null when not verified. */
	approved?: { front: string | null; back: string | null } | null;
	/** The photos waiting for a reviewer; null when nothing is. */
	pending?: { front: string | null; back: string | null } | null;
	/** How long the links stay valid. */
	expiresInSeconds: number;
};

/**
 * The ID card photos this account submitted — front and back, never the face
 * video. The links expire after a few minutes, so fetch them when shown.
 */
async function getDocuments() {
	return await api.fetchJson<DocumentsResponse>(VERIFICATION_URL.documents, {
		method: "GET",
		requiresAuth: true,
		silentMessage: true,
	});
}

/** A pending request to delete the user's identity verification data. */
export type IdentityDeletionRequest = {
	id: string;
	status: "pending" | "completed" | "cancelled";
	requestedAt: string;
	/** The earliest the data is deleted on its own — moves back 30 days with each reminder. */
	scheduledAt: string;
	/** How many times they were told to leave their shifts on ID jobs first. */
	reminderCount: number;
};

export type IdentityDeletionState = {
	request: IdentityDeletionRequest | null;
	/** Upcoming shifts on jobs that need an ID card — each holds the deletion up. */
	upcomingShiftCount: number;
};

/** The user's pending deletion request, if any. */
async function getDeletion() {
	return await api.fetchJson<IdentityDeletionState>(VERIFICATION_URL.deletion, {
		method: "GET",
		requiresAuth: true,
		silentMessage: true,
	});
}

/**
 * Asks for the ID card photos and face video to be deleted, keeping the
 * account. Held 30 days — an admin may confirm sooner.
 */
async function requestDeletion() {
	return await api.fetchJson<IdentityDeletionState & { error?: string }>(
		VERIFICATION_URL.deletion,
		{ method: "POST", requiresAuth: true },
	);
}

/** Withdraws the pending request. */
async function cancelDeletion() {
	return await api.fetchJson<{ cancelled?: boolean; error?: string }>(
		VERIFICATION_URL.deletion,
		{ method: "DELETE", requiresAuth: true },
	);
}

const VerificationApi = {
	getStatus,
	withdrawSubmission,
	requestUpload,
	confirmSubmission,
	requestCode,
	listCodes,
	revokeCode,
	revokeAllCodes,
	getDocuments,
	getDeletion,
	requestDeletion,
	cancelDeletion,
} as const;

export default VerificationApi;
