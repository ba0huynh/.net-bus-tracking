import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Toast from "react-native-toast-message";
import { keepMedia } from "@/common/functions/keep-media";
import type { VisibilityType } from "@/common/types/entity.type";
import type { CategoryType } from "@/entities/category.entity";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { refreshEmployerJobs } from "@/features/job/employer-jobs.keys";
import { notifyIfFlagged } from "@/features/job/job-moderation";
import JobAiApi, { JobAiError } from "@/features/job-ai/job-ai.api";
import {
	withCategories,
	withImageMoved,
	withImageRemoved,
	withImagesAdded,
	withPlaceAdded,
	withPlaceRemoved,
	withPlaceUpdated,
	withSettings,
	withShiftAdded,
	withShiftDuplicated,
	withShiftRemoved,
	withShiftUpdated,
	withVisibility,
} from "@/features/job-ai/job-ai.draft";
import {
	JOB_AI_LIMITS,
	type JobAiAttachment,
	type JobAiDraft,
	type JobAiDraftPlace,
	type JobAiDraftShift,
	type JobAiSettings,
} from "@/features/job-ai/job-ai.type";
import { ensureSellerTerms } from "@/features/seller-terms/seller-terms.store";
import { isUserIdVerified } from "@/features/verification/verification-status";
import useTranslate from "@/hooks/translate.hook";
import { HandledRefusalError, RequestTimeoutError } from "@/utils/api";

/**
 * expo-document-picker if this build has it — guarded like in
 * `field-upload-input.tsx`: a native module missing from an older binary must
 * not take the screen down with it.
 */
let DocumentPicker: typeof import("expo-document-picker") | null = null;
try {
	DocumentPicker = require("expo-document-picker");
} catch {
	DocumentPicker = null;
}

const PDF_MIME = "application/pdf";

export type JobAiStep = "input" | "analyzing" | "review";

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function useJobAiView() {
	const { t } = useTranslate("view:jobAiAssistant.");
	const {
		token,
		showAuthModal,
		state: { auth },
	} = useAuth();
	const { i18n } = useTranslation();
	const [step, setStep] = useState<JobAiStep>("input");
	const [text, setText] = useState("");
	const [attachments, setAttachments] = useState<JobAiAttachment[]>([]);
	const [draft, setDraft] = useState<JobAiDraft | null>(null);
	const [isCreating, setIsCreating] = useState(false);
	// Only an identity-verified employer posts to the public search (the job
	// form's rule).
	const isVerified = isUserIdVerified(auth?.user);

	const canAnalyze = text.trim().length > 0 || attachments.length > 0;

	const add = (picked: JobAiAttachment[]) => {
		setAttachments((prev) => [...prev, ...picked]);
	};

	const pickImages = async () => {
		const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (status !== "granted") return;
		const result = await ImagePicker.launchImageLibraryAsync({
			mediaTypes: ["images"],
			allowsMultipleSelection: true,
			orderedSelection: true,
			quality: 0.8,
		});
		if (result.canceled) return;
		add(
			keepMedia(result.assets, "image").map((asset) => ({
				id: newId(),
				kind: "image" as const,
				uri: asset.uri,
				name: asset.fileName ?? undefined,
				mimeType: asset.mimeType,
			})),
		);
	};

	const pickPdfs = async () => {
		if (!DocumentPicker) {
			Toast.show({ type: "error", text1: t("pickerUnavailable") });
			return;
		}
		const result = await DocumentPicker.getDocumentAsync({
			type: PDF_MIME,
			multiple: true,
			copyToCacheDirectory: true,
		});
		if (result.canceled) return;
		add(
			result.assets
				// The web dialog can be switched to "All files"; only PDFs go through.
				.filter(
					(asset) =>
						asset.mimeType === PDF_MIME || /\.pdf$/i.test(asset.name ?? ""),
				)
				.map((asset) => ({
					id: newId(),
					kind: "pdf" as const,
					uri: asset.uri,
					name: asset.name,
					mimeType: PDF_MIME,
				})),
		);
	};

	const removeAttachment = (id: string) =>
		setAttachments((prev) => prev.filter((a) => a.id !== id));

	/** Why it failed, in words the employer can act on. */
	const failureMessage = (error: unknown) => {
		const status = error instanceof JobAiError ? error.status : 0;
		if (status === 429) return t("rateLimited");
		if (status === 503) return t("notSetUp");
		if (status === 413) return t("filesTooLarge");
		if (status === 502 || status === 504 || status === 524) return t("aiBusy");
		// No status at all: the wait ran out, or the connection dropped.
		if (error instanceof RequestTimeoutError || error instanceof TypeError)
			return t("tookTooLong");
		return status ? `${t("analyzeFailed")} (${status})` : t("analyzeFailed");
	};

	const analyze = async () => {
		if (!canAnalyze) return;
		if (!token || !auth) return showAuthModal();
		setStep("analyzing");
		try {
			const result = await JobAiApi.analyze({
				text,
				attachments,
				token,
				userId: auth.user.id,
				language: i18n.language === "en" ? "en" : "vi",
			});
			setDraft(result);
			setStep("review");
		} catch (error) {
			Toast.show({ type: "error", text1: failureMessage(error) });
			setStep("input");
		}
	};

	/** Back to the dump, keeping what was typed and added. */
	const backToInput = () => setStep("input");

	const updateDraft = (patch: Partial<JobAiDraft>) =>
		setDraft((prev) => (prev ? { ...prev, ...patch } : prev));

	const edit = (change: (draft: JobAiDraft) => JobAiDraft) =>
		setDraft((prev) => (prev ? change(prev) : prev));

	/** Pictures added on the review screen join the attachments and the job. */
	const addJobImages = (assets: ImagePicker.ImagePickerAsset[]) => {
		const added: JobAiAttachment[] = assets.map((asset) => ({
			id: newId(),
			kind: "image",
			uri: asset.uri,
			name: asset.fileName ?? undefined,
			mimeType: asset.mimeType,
		}));
		setAttachments((prev) => [...prev, ...added]);
		edit((d) =>
			withImagesAdded(
				d,
				added.map((a) => a.id),
			),
		);
	};
	const removeJobImage = (index: number) =>
		edit((d) => withImageRemoved(d, index));
	const moveJobImage = (from: number, to: number) =>
		edit((d) => withImageMoved(d, from, to));

	const updateSettings = (key: keyof JobAiSettings, value: boolean) =>
		edit((d) => withSettings(d, key, value));
	const setVisibility = (visibility: VisibilityType) =>
		edit((d) => withVisibility(d, visibility));
	const setCategories = (categories: CategoryType[]) =>
		edit((d) => withCategories(d, categories));

	const updatePlace = (id: string, patch: Partial<JobAiDraftPlace>) =>
		edit((d) => withPlaceUpdated(d, id, patch));
	const addPlace = (place: JobAiDraftPlace) =>
		edit((d) => withPlaceAdded(d, place));
	const removePlace = (id: string) => edit((d) => withPlaceRemoved(d, id));

	const updateShift = (id: string, patch: Partial<JobAiDraftShift>) =>
		edit((d) => withShiftUpdated(d, id, patch));
	const addShift = () => edit((d) => withShiftAdded(d, `shift-${newId()}`));
	const duplicateShift = (id: string) =>
		edit((d) => withShiftDuplicated(d, id, `shift-${newId()}`));
	const removeShift = (id: string) => edit((d) => withShiftRemoved(d, id));

	const create = async () => {
		if (!draft || isCreating) return;
		if (!token || !auth) return showAuthModal();
		setIsCreating(true);
		try {
			// The seller commitment comes before the first job — before the places
			// are saved too. Put off ("Để sau"), nothing is created.
			if (!(await ensureSellerTerms())) return;
			const { jobId, skippedPlaces, moderationStatus } = await JobAiApi.create({
				draft,
				attachments,
				token,
			});
			refreshEmployerJobs();
			Toast.show({
				type: "success",
				text1: t("created"),
				text2:
					skippedPlaces > 0
						? t("placesSkipped", { count: skippedPlaces })
						: undefined,
			});
			// Created, but held back from search until reviewed: say so.
			notifyIfFlagged(moderationStatus);
			router.replace(`/employer/jobs/${jobId}`);
		} catch (error) {
			// Banned, restricted, commitment missing: already explained.
			if (error instanceof HandledRefusalError) return;
			// Part of it may exist by now (the job without all its shifts): the
			// employer is told to check the job list rather than to retry blindly.
			Toast.show({ type: "error", text1: t("createFailed") });
		} finally {
			setIsCreating(false);
		}
	};

	return {
		t,
		step,
		text,
		setText,
		attachments,
		pickImages,
		pickPdfs,
		removeAttachment,
		canAnalyze,
		analyze,
		draft,
		updateDraft,
		isVerified,
		addJobImages,
		removeJobImage,
		moveJobImage,
		updateSettings,
		setVisibility,
		setCategories,
		updatePlace,
		addPlace,
		removePlace,
		updateShift,
		addShift,
		duplicateShift,
		removeShift,
		backToInput,
		create,
		isCreating,
	};
}
