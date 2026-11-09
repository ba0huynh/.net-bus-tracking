import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	RefreshControl,
	ScrollView, 
	Pressable,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { useForm, useSelector } from "@tanstack/react-form";
import { keepMedia } from "@/common/functions/keep-media";
import { IdVerificationStatusTypes } from "@/common/types/entity.type";
import { ConfirmModal } from "@/components/modals/Confirm";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { queryClient } from "@/features/query/query-client";
import VerificationApi, {
	toAllowedImageMime,
	VerificationErrorCodes,
	VIDEO_MIME,
	verificationPageUrl } from "@/features/verification/verification.api";
import { verificationKeys } from "@/features/verification/verification.query";
import { verificationCodeKeys } from "@/features/verification/verification-codes.query";
import {
	hasPendingSubmission,
	isUserIdVerified,
	wasSubmissionRejected } from "@/features/verification/verification-status";
import useViewMode from "@/features/view-mode/view-mode.hook";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import FileService from "@/services/File";
import FaceScanCamera from "@/views/verification/components/FaceScanCamera";
import IdCardUpload from "@/views/verification/components/IdCardUpload";
import IdentityDeletionSection from "@/views/verification/components/identity-deletion-section";
import SubmittedIdCards from "@/views/verification/components/submitted-id-cards";
import VerificationCodeModal from "@/views/verification/components/verification-code-modal";

type Step = "intro" | "id" | "face" | "done";
const STEPS: Step[] = ["intro", "id", "face", "done"];

const ProgressDots = ({ current }: { current: Step }) => {
	const { colors } = useTheme();
	const idx = STEPS.indexOf(current);
	return (
		<View surface="transparent" style={dotStyles.row}>
			{[1, 2].map((i) => (
				<View
					key={i}
					surface="transparent"
					style={[
						dotStyles.dot,
						i < idx
							? { backgroundColor: colors.success }
							: i === idx
								? {
										backgroundColor: colors.primary,
										borderWidth: 2,
										borderColor: colors.primarySubtle }
								: { backgroundColor: colors.border },
					]}
				>
					{i < idx && <Feather name="check" size={10} color="#fff" />}
				</View>
			))}
		</View>
	);
};

const dotStyles = StyleSheet.create({
	row: { flexDirection: "row", gap: 8, alignItems: "center" },
	dot: {
		width: 24,
		height: 24,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center" } });

export default function VerificationView() {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const {
		state: { auth },
		patchUser } = useAuth();
	const insets = useSafeAreaInsets();
	const { isIOS } = usePlatform();
	/**
	 * iOS gets a stack header from the root layout, which already clears the
	 * notch — adding the inset on top of it double-spaced the screen. Android
	 * has no header here, so it clears the status bar itself.
	 */
	const { isDesktop } = useResponsive();
	const { isEmployer } = useViewMode();

	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace(isEmployer ? "/employer/profile" : "/profile");
		}
	};

	const topInset = isIOS ? 0 : insets.top;
	const [step, setStep] = useState<Step>("intro");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [isCodeVisible, setIsCodeVisible] = useState(false);
	/** A verified person chose to send new card photos: show the form again. */
	const [isUpdating, setIsUpdating] = useState(false);
	// A pending request to delete the ID data — new photos would be deleted with
	// it, so the server refuses them and the button is hidden.
	const [isDeletionPending, setIsDeletionPending] = useState(false);
	const [isWithdrawConfirmVisible, setIsWithdrawConfirmVisible] =
		useState(false);
	const [isWithdrawing, setIsWithdrawing] = useState(false);
	const [isRefreshing, setIsRefreshing] = useState(false);

	/**
	 * Pull to refresh: the status from the server (a review may have finished
	 * since the app opened), then the photos, codes and deletion state under it.
	 */
	const handleRefresh = async () => {
		setIsRefreshing(true);
		try {
			const status = await VerificationApi.getStatus();
			if (status.idSubmissionStatus)
				patchUser({
					idSubmissionStatus: status.idSubmissionStatus,
					...(status.idVerificationStatus && {
						idVerificationStatus: status.idVerificationStatus }),
					...(typeof status.isIdVerified === "boolean" && {
						isIdVerified: status.isIdVerified }) });
			await Promise.all([
				queryClient.refetchQueries({ queryKey: verificationKeys.all }),
				queryClient.refetchQueries({ queryKey: verificationCodeKeys.list }),
			]);
		} catch {
			Toast.show({ type: "error", text1: t("verification.refreshFailed") });
		} finally {
			setIsRefreshing(false);
		}
	};
	const refreshControl = (
		<RefreshControl
			refreshing={isRefreshing}
			onRefresh={handleRefresh}
			tintColor={colors.primary}
			colors={[colors.primary]}
			progressViewOffset={topInset}
		/>
	);
	// Kept so a failed submission can be retried without re-recording.
	const [lastAttempt, setLastAttempt] = useState<{
		videoUri: string;
		challenges: string[];
	} | null>(null);

	const form = useForm({
		defaultValues: {
			frontImg: null as ImagePicker.ImagePickerAsset | null,
			backImg: null as ImagePicker.ImagePickerAsset | null } });

	const frontImg = useSelector(form.store, (s) => s.values.frontImg);
	const backImg = useSelector(form.store, (s) => s.values.backImg);

	const assignPickedImages = (
		side: "front" | "back",
		assets: ImagePicker.ImagePickerAsset[],
	) => {
		if (!assets.length) return;
		if (side === "front") {
			(form.setFieldValue as any)("frontImg", assets[0] ?? null);
			if (assets[1]) (form.setFieldValue as any)("backImg", assets[1]);
		} else {
			(form.setFieldValue as any)("backImg", assets[0] ?? null);
			if (assets[1]) (form.setFieldValue as any)("frontImg", assets[1]);
		}
	};

	const pickIdImageFromLibrary = async (side: "front" | "back") => {
		const res = await ImagePicker.launchImageLibraryAsync({
			// iOS: JPEG rather than HEIC, which the server does not take.
			preferredAssetRepresentationMode:
				ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
			mediaTypes: ["images"],
			allowsMultipleSelection: true,
			selectionLimit: 2,
			quality: 0.9 });
		if (!res.canceled) {
			const picked = keepMedia(res.assets).slice(0, 2);
			if (picked.length) assignPickedImages(side, picked);
		}
	};

	const pickIdImageFromCamera = async (side: "front" | "back") => {
		const permission = await ImagePicker.requestCameraPermissionsAsync();
		if (!permission.granted) return;
		const res = await ImagePicker.launchCameraAsync({
			mediaTypes: ["images"],
			allowsEditing: true,
			aspect: [85, 54],
			quality: 0.9 });
		if (!res.canceled) {
			assignPickedImages(side, [res.assets[0]]);
		}
	};

	const handleSwapIdSides = () => {
		const prevFront = form.state.values.frontImg;
		const prevBack = form.state.values.backImg;
		(form.setFieldValue as any)("frontImg", prevBack);
		(form.setFieldValue as any)("backImg", prevFront);
	};
	/**
	 * Uploads the three files against a fresh set of permits.
	 *
	 * A permit is good for one PUT and one hour, so a retry asks for new URLs
	 * rather than reusing the old ones.
	 */
	const uploadFiles = async (videoUri: string) => {
		if (!frontImg || !backImg) return false;
		const frontType = toAllowedImageMime(frontImg.mimeType);
		const backType = toAllowedImageMime(backImg.mimeType);

		const { frontUrl, backUrl, videoUrl } = await VerificationApi.requestUpload(
			{
				front: frontType,
				back: backType,
				video: VIDEO_MIME },
		);

		const results = await Promise.all([
			FileService.upload({ url: videoUrl, file: videoUri, type: VIDEO_MIME }),
			FileService.upload({
				url: frontUrl,
				file: frontImg.uri,
				type: frontType }),
			FileService.upload({ url: backUrl, file: backImg.uri, type: backType }),
		]);
		return results.every((r) => r.ok);
	};

	const handleSubmit = async (videoUri: string, challenges: string[]) => {
		if (!frontImg || !backImg || !auth) return;
		setLastAttempt({ videoUri, challenges });
		setIsSubmitting(true);
		setSubmitError(null);
		try {
			await uploadFiles(videoUri);

			// Step 3 is what submits. The server checks storage before accepting, so
			// `files-missing` means a PUT was lost, not that the capture was bad —
			// re-uploading is the fix, and sending the user back to re-record would
			// be punishing them for a network blip. Step 3 is idempotent.
			let result = await VerificationApi.confirmSubmission(challenges);
			if (result.error === VerificationErrorCodes.FilesMissing) {
				await uploadFiles(videoUri);
				result = await VerificationApi.confirmSubmission(challenges);
			}

			if (!result.idVerificationStatus) {
				setSubmitError(result.message ?? t("verification.error.submitFailed"));
				return;
			}

			// Straight from the response rather than assumed. Refetching the session
			// would navigate away mid-flow, so the cached user is patched instead —
			// enough for every gate and badge to stop saying "not verified".
			patchUser({
				idVerificationStatus: result.idVerificationStatus,
				...(result.idSubmissionStatus && {
					idSubmissionStatus: result.idSubmissionStatus }) });
			setStep("done");
		} catch {
			// Previously swallowed in silence, which left the user staring at the
			// camera with no idea the upload had failed.
			setSubmitError(t("verification.error.submitFailed"));
		} finally {
			setIsSubmitting(false);
		}
	};

	/** Takes back the submission waiting for review; the status comes from the reply. */
	const handleWithdraw = async () => {
		setIsWithdrawConfirmVisible(false);
		setIsWithdrawing(true);
		try {
			const result = await VerificationApi.withdrawSubmission();
			if (!result.idSubmissionStatus) {
				Toast.show({
					type: "error",
					text1: result.message ?? t("verification.withdraw.failed") });
				return;
			}
			patchUser({
				idSubmissionStatus: result.idSubmissionStatus,
				...(result.idVerificationStatus && {
					idVerificationStatus: result.idVerificationStatus }) });
			setStep("intro");
			form.reset();
			Toast.show({ type: "success", text1: t("verification.withdraw.done") });
		} catch {
			Toast.show({ type: "error", text1: t("verification.withdraw.failed") });
		} finally {
			setIsWithdrawing(false);
		}
	};

	// ── Nothing to submit ─────────────────────────────────────────────────────
	// This screen is reached from apply gates as often as from the profile, so
	// it has to answer for itself rather than trusting the caller to check. The
	// `done` step is excluded: a submit that just happened owns its own screen.
	const isVerified = isUserIdVerified(auth?.user);
	const isWaiting = hasPendingSubmission(auth?.user);
	if (step !== "done" && !isUpdating && (isWaiting || isVerified)) {
		// "Pending" is a first submission. A verified person whose new photos are
		// with a reviewer is still verified, so they get the verified screen with
		// a note about the new photos.
		const isPending = isWaiting && !isVerified;
		const hasNewPhotosWaiting = isWaiting && isVerified;
		return (
			<ScrollView
				style={[s.screen, { backgroundColor: colors.background }]}
				// Scrolls because the pending view also shows the submitted card
				// photos, which can push the buttons past a short screen. `flexGrow`
				// keeps it centred when everything fits.
				contentContainerStyle={[
					s.center,
					{
						flexGrow: 1,
						paddingTop: isDesktop ? 16 : topInset + 24,
						paddingBottom: insets.bottom + 24 },
				]}
				refreshControl={refreshControl}
			>
				{isDesktop && (
					<View surface="transparent" style={s.desktopHeader}>
						<TouchableOpacity
							onPress={handleBack}
							style={[s.backBtn, { backgroundColor: colors.surface }]}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
						>
							<Feather name="arrow-left" size={20} color={colors.textMuted} />
						</TouchableOpacity>
						<Text style={[s.desktopHeaderTitle, { color: colors.text }]}>
							{isPending
								? t("verification.pending.title")
								: t("verification.alreadyVerified.title")}
						</Text>
						<View style={{ width: 36 }} />
					</View>
				)}
				<View surface="transparent" style={s.desktopCenterWrap}>
				<View
					surface="transparent"
					style={[
						s.successCircle,
						{
							backgroundColor: isPending
								? colors.primaryMuted
								: colors.successSubtle },
					]}
				>
					<Feather
						name={isPending ? "clock" : "check"}
						size={44}
						color={isPending ? colors.primary : colors.success}
					/>
				</View>
				<Text variant="heading" style={s.heroTitle}>
					{isPending
						? t("verification.pending.title")
						: t("verification.alreadyVerified.title")}
				</Text>
				<Text
					variant="muted"
					style={[s.heroSub, { marginBottom: 0, textAlign: "center" }]}
				>
					{isPending
						? t("verification.pending.subtitle")
						: t("verification.alreadyVerified.subtitle")}
				</Text>
				{/* What they sent — while waiting, and once verified too. Card photos
            only, never the face video; hides itself when nothing is stored.
            Taking back the pending photos sits under them; deleting the
            verified ones (only once verified) under those. Not the same thing:
            withdrawing leaves anything approved alone. */}
				<SubmittedIdCards
					pendingFooter={
						isWaiting && (
							<TouchableOpacity
								onPress={() => setIsWithdrawConfirmVisible(true)}
								disabled={isWithdrawing}
								activeOpacity={0.7}
								accessibilityRole="button"
								style={{
									flexDirection: "row",
									alignItems: "center",
									gap: 6,
									paddingVertical: 6 }}
							>
								{isWithdrawing ? (
									<ActivityIndicator size="small" color={colors.danger} />
								) : (
									<Feather name="x-circle" size={15} color={colors.danger} />
								)}
								<Text
									style={{
										color: colors.danger,
										fontWeight: "700",
										fontSize: 14 }}
								>
									{t(
										isPending
											? "verification.withdraw.button"
											: "verification.withdraw.newPhotosButton",
									)}
								</Text>
							</TouchableOpacity>
						)
					}
					approvedFooter={
						isVerified && (
							<IdentityDeletionSection onPendingChange={setIsDeletionPending} />
						)
					}
				/>
				{/* New photos from a verified person: they stay verified meanwhile */}
				{hasNewPhotosWaiting && (
					<View
						surface="transparent"
						style={{
							flexDirection: "row",
							gap: 10,
							alignItems: "flex-start",
							alignSelf: "stretch",
							padding: 12,
							borderRadius: 14,
							borderWidth: 1,
							borderColor: colors.warning + "55",
							backgroundColor: colors.warning + "14" }}
					>
						<Feather name="clock" size={18} color={colors.warning} />
						<Text
							style={{
								flex: 1,
								fontSize: 13,
								lineHeight: 19,
								color: colors.text }}
						>
							{t("verification.update.pendingNotice")}
						</Text>
					</View>
				)}
				{/* Their last new photos were turned down: still verified, old photos */}
				{isVerified && !isWaiting && wasSubmissionRejected(auth?.user) && (
					<Text
						variant="muted"
						style={{
							fontSize: 13,
							lineHeight: 19,
							textAlign: "center",
							maxWidth: 360 }}
					>
						{t("verification.update.rejectedNotice")}
					</Text>
				)}
				{/* Replacing the card photos — the form again, verification kept */}
				{isVerified && !isWaiting && !isDeletionPending && (
					<TouchableOpacity
						onPress={() => {
							setIsUpdating(true);
							setStep("intro");
						}}
						activeOpacity={0.7}
						accessibilityRole="button"
						style={{
							flexDirection: "row",
							alignItems: "center",
							gap: 6,
							paddingVertical: 6 }}
					>
						<Feather name="refresh-cw" size={15} color={colors.primary} />
						<Text
							style={{ color: colors.primary, fontWeight: "700", fontSize: 14 }}
						>
							{t("verification.update.button")}
						</Text>
					</TouchableOpacity>
				)}
				{/* Only a verified account has anything worth showing someone. */}
				{!isPending && (
					<TouchableOpacity
						style={[
							s.primaryBtn,
							{
								backgroundColor: colors.primary,
								paddingHorizontal: 32,
								marginTop: 8 },
						]}
						onPress={() => setIsCodeVisible(true)}
					>
						<Feather name="share-2" size={18} color="#fff" />
						<Text style={s.primaryBtnText}>
							{t("verification.code.showButton")}
						</Text>
					</TouchableOpacity>
				)}
				{/* What the button is for, before anyone has to guess */}
				{!isPending && (
					<Text
						variant="muted"
						style={{
							fontSize: 13,
							lineHeight: 19,
							textAlign: "center",
							maxWidth: 360 }}
					>
						{t("verification.code.hint", {
							url: verificationPageUrl().replace(/^https?:\/\//, "") })}
					</Text>
				)}
				{/* Every code handed out, and taking them back */}
				{!isPending && (
					<TouchableOpacity
						onPress={() => router.push("/verification-codes")}
						activeOpacity={0.7}
						accessibilityRole="button"
						style={{ paddingVertical: 6 }}
					>
						<Text
							style={{ color: colors.primary, fontWeight: "700", fontSize: 14 }}
						>
							{t("verification.codes.manageLink")}
						</Text>
					</TouchableOpacity>
				)}

				<TouchableOpacity
					style={[
						isPending ? s.primaryBtn : s.secondaryBtn,
						isPending
							? {
									backgroundColor: colors.primary,
									paddingHorizontal: 32,
									marginTop: 8 }
							: { borderColor: colors.border },
					]}
					onPress={() => router.back()}
				>
					<Text
						style={
							isPending
								? s.primaryBtnText
								: [s.secondaryBtnText, { color: colors.text }]
						}
					>
						{t("verification.done.backButton")}
					</Text>
				</TouchableOpacity>

				<ConfirmModal
					visible={isWithdrawConfirmVisible}
					variant="destructive"
					title={t(
						isPending
							? "verification.withdraw.confirmTitle"
							: "verification.withdraw.newPhotosConfirmTitle",
					)}
					description={t(
						isPending
							? "verification.withdraw.confirmBody"
							: "verification.withdraw.newPhotosConfirmBody",
					)}
					confirmLabel={t("verification.withdraw.confirmButton")}
					cancelLabel={t("common.cancel")}
					onConfirm={handleWithdraw}
					onCancel={() => setIsWithdrawConfirmVisible(false)}
				/>

				{/* Mounted only while open, so every open fetches a fresh code and a
            dead one from a previous open is never briefly on screen. */}
				{isCodeVisible && (
					<VerificationCodeModal
						visible={isCodeVisible}
						onVisibleChange={setIsCodeVisible}
					/>
				)}
				</View>
			</ScrollView>
		);
	}

	// ── Intro ─────────────────────────────────────────────────────────────────
	if (step === "intro") {
		return (
			<View
				surface="background"
				style={[
					s.screen,
					{ paddingTop: isDesktop ? 16 : topInset + 16, paddingBottom: insets.bottom + 24 },
				]}
			>
				{isDesktop && (
					<View surface="transparent" style={s.desktopHeader}>
						<TouchableOpacity
							onPress={handleBack}
							style={[s.backBtn, { backgroundColor: colors.surface }]}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
						>
							<Feather name="arrow-left" size={20} color={colors.textMuted} />
						</TouchableOpacity>
						<Text style={[s.desktopHeaderTitle, { color: colors.text }]}>
							{t("verification.intro.title")}
						</Text>
						<View style={{ width: 36 }} />
					</View>
				)}
				<View surface="transparent" style={s.desktopWrap}>
				<ScrollView
					contentContainerStyle={s.introScroll}
					showsVerticalScrollIndicator={false}
					refreshControl={refreshControl}
				>
					<View
						surface="transparent"
						style={[s.badge, { backgroundColor: colors.primaryMuted }]}
					>
						<MaterialCommunityIcons
							name="shield-check"
							size={32}
							color={colors.primary}
						/>
					</View>

					<Text variant="heading" style={s.heroTitle}>
						{t("verification.intro.title")}
					</Text>
					<Text variant="muted" style={s.heroSub}>
						{t("verification.intro.subtitle")}
					</Text>

					{/* Turned down last time: say so before they try again */}
					{!isUserIdVerified(auth?.user) &&
						wasSubmissionRejected(auth?.user) && (
							<View
								surface="transparent"
								style={{
									flexDirection: "row",
									gap: 10,
									alignItems: "flex-start",
									alignSelf: "stretch",
									padding: 12,
									marginBottom: 16,
									borderRadius: 14,
									borderWidth: 1,
									borderColor: colors.danger + "55",
									backgroundColor: colors.danger + "10" }}
							>
								<Feather name="alert-circle" size={18} color={colors.danger} />
								<Text
									style={{
										flex: 1,
										fontSize: 13,
										lineHeight: 19,
										color: colors.text }}
								>
									{t("verification.intro.rejectedNotice")}
								</Text>
							</View>
						)}

					<View surface="transparent" style={s.stepsList}>
						{[
							{
								icon: "credit-card",
								label: t("verification.intro.step1Label"),
								desc: t("verification.intro.step1Desc") },
							{
								icon: "account-outline",
								label: t("verification.intro.step2Label"),
								desc: t("verification.intro.step2Desc") },
						].map((item, i) => (
							<View
								key={i}
								surface="background"
								style={[s.stepItem, { borderColor: colors.border }]}
							>
								<View
									surface="transparent"
									style={[
										s.stepNumWrap,
										{ backgroundColor: colors.primaryMuted },
									]}
								>
									<Text variant="primary" style={s.stepNum}>
										{i + 1}
									</Text>
								</View>
								<MaterialCommunityIcons
									name={item.icon as any}
									size={22}
									color={colors.primary}
									style={s.stepIcon}
								/>
								<View surface="transparent" style={{ flex: 1 }}>
									<Text variant="default" style={s.stepLabel}>
										{item.label}
									</Text>
									<Text variant="muted" style={s.stepDesc}>
										{item.desc}
									</Text>
								</View>
							</View>
						))}
					</View>

					<View
						surface="background"
						style={[s.privacyNote, { borderColor: colors.border }]}
					>
						<Feather name="lock" size={13} color={colors.textMuted} />
						<Text variant="muted" style={s.privacyText}>
							{t("verification.intro.privacy")}
						</Text>
					</View>
				</ScrollView>

				<TouchableOpacity
					// Outside the scroll, so it needs the content's 24px gutter itself.
					style={[
						s.primaryBtn,
						{ backgroundColor: colors.primary, marginHorizontal: 24 },
					]}
					onPress={() => setStep("id")}
					activeOpacity={0.85}
				>
					<Text style={s.primaryBtnText}>
						{t("verification.intro.startButton")}
					</Text>
					<Feather name="arrow-right" size={18} color="#fff" />
				</TouchableOpacity>
				</View>
			</View>
		);
	}

	// ── Done ──────────────────────────────────────────────────────────────────
	if (step === "done") {
		return (
			<View
				surface="background"
				style={[
					s.screen,
					s.center,
					{ paddingTop: isDesktop ? 24 : topInset, paddingBottom: insets.bottom + 24 },
				]}
			>
				<View surface="transparent" style={s.desktopCenterWrap}>
				<View
					surface="transparent"
					style={[s.successCircle, { backgroundColor: colors.successSubtle }]}
				>
					<Feather name="check" size={44} color={colors.success} />
				</View>
				<Text variant="heading" style={s.heroTitle}>
					{t("verification.done.title")}
				</Text>
				<Text
					variant="muted"
					style={[s.heroSub, { marginBottom: 0, textAlign: "center" }]}
				>
					{t("verification.done.subtitle")}
				</Text>
				<TouchableOpacity
					style={[
						s.primaryBtn,
						{
							backgroundColor: colors.primary,
							paddingHorizontal: 32,
							marginTop: 8 },
					]}
					onPress={() => router.back()}
				>
					<Text style={s.primaryBtnText}>
						{t("verification.done.backButton")}
					</Text>
				</TouchableOpacity>
				</View>
			</View>
		);
	}

	// ── Face scan ─────────────────────────────────────────────────────────────
	if (step === "face") {
		return (
			<View surface="transparent" style={{ flex: 1 }}>
				<FaceScanCamera
					onBack={() => setStep("id")}
					onScanDone={(uri, challenges) => handleSubmit(uri, challenges)}
				/>
				{isSubmitting && (
					<View
						surface="transparent"
						style={[
							s.submittingOverlay,
							{ backgroundColor: colors.background + "E6" },
						]}
					>
						<ActivityIndicator size="large" color={colors.primary} />
						<Text variant="default" style={s.submittingText}>
							{t("verification.submitting.uploading")}
						</Text>
						<Text variant="muted" style={s.submittingSubText}>
							{t("verification.submitting.dontClose")}
						</Text>
					</View>
				)}

				{/* The capture is already in hand, so a failed upload offers a retry
            rather than sending the user back through the whole scan. */}
				{!isSubmitting && !!submitError && (
					<View
						surface="transparent"
						style={[
							s.submittingOverlay,
							{ backgroundColor: colors.background + "E6" },
						]}
					>
						<Feather name="alert-circle" size={40} color={colors.danger} />
						<Text variant="default" style={s.submittingText}>
							{t("verification.error.title")}
						</Text>
						<Text variant="muted" style={[s.errorText, { maxWidth: 300 }]}>
							{submitError}
						</Text>
						<View surface="transparent" style={s.overlayActions}>
							<TouchableOpacity
								style={[s.secondaryBtn, { borderColor: colors.border }]}
								onPress={() => {
									setSubmitError(null);
									setStep("id");
								}}
							>
								<Text style={[s.secondaryBtnText, { color: colors.text }]}>
									{t("verification.error.back")}
								</Text>
							</TouchableOpacity>
							<TouchableOpacity
								style={[
									s.primaryBtn,
									{ backgroundColor: colors.primary, paddingHorizontal: 28 },
								]}
								onPress={() =>
									lastAttempt &&
									handleSubmit(lastAttempt.videoUri, lastAttempt.challenges)
								}
							>
								<Text style={s.primaryBtnText}>
									{t("verification.error.retry")}
								</Text>
							</TouchableOpacity>
						</View>
					</View>
				)}
			</View>
		);
	}

	// ── ID upload ─────────────────────────────────────────────────────────────
	return (
		<View
			surface="background"
			style={[
				s.screen,
				{ paddingTop: isDesktop ? 16 : topInset + 16, paddingBottom: insets.bottom + 24 },
			]}
		>
			<View surface="transparent" style={s.desktopWrap}>
			<View surface="transparent" style={s.header}>
				<TouchableOpacity
					onPress={() => setStep("intro")}
					style={[s.backBtn, { backgroundColor: colors.surface }]}
				>
					<Feather name="arrow-left" size={20} color={colors.textMuted} />
				</TouchableOpacity>
				<ProgressDots current={step} />
				<View surface="transparent" style={{ width: 36 }} />
			</View>

			<IdCardUpload
				frontImg={frontImg}
				backImg={backImg}
				onPickFrontFromLibrary={() => pickIdImageFromLibrary("front")}
				onPickBackFromLibrary={() => pickIdImageFromLibrary("back")}
				onPickFrontFromCamera={() => pickIdImageFromCamera("front")}
				onPickBackFromCamera={() => pickIdImageFromCamera("back")}
				onSwapSides={handleSwapIdSides}
			/>

			<View surface="transparent" style={s.bottomBar}>
				<TouchableOpacity
					style={[
						s.primaryBtn,
						{ backgroundColor: colors.primary },
						(!frontImg || !backImg) && { backgroundColor: colors.border },
					]}
					disabled={!frontImg || !backImg}
					onPress={() => setStep("face")}
					activeOpacity={0.85}
				>
					<Text style={s.primaryBtnText}>
						{t("verification.id.nextButton")}
					</Text>
					<Feather name="arrow-right" size={18} color="#fff" />
				</TouchableOpacity>
			</View>
			</View>
		</View>
	);
}

const s = StyleSheet.create({
	screen: {
		flex: 1 },
	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		width: "100%",
		maxWidth: 680,
		alignSelf: "center",
		paddingHorizontal: 24,
		marginBottom: 16 },
	desktopHeaderTitle: {
		fontSize: 18,
		fontWeight: "700" },
	desktopWrap: {
		flex: 1,
		width: "100%",
		maxWidth: 680,
		alignSelf: "center" },
	desktopCenterWrap: {
		width: "100%",
		maxWidth: 680,
		alignSelf: "center",
		alignItems: "center",
		gap: 16 },
	center: {
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 32,
		gap: 16 },
	submittingOverlay: {
		...StyleSheet.absoluteFill,
		alignItems: "center",
		justifyContent: "center",
		gap: 16 },
	submittingText: {
		fontSize: 17,
		fontWeight: "700" },
	submittingSubText: {
		fontSize: 13 },
	introScroll: {
		paddingHorizontal: 24,
		paddingBottom: 16,
		gap: 4 },
	badge: {
		width: 64,
		height: 64,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 20,
		alignSelf: "flex-start" },
	heroTitle: {
		fontSize: 32,
		fontWeight: "800",
		letterSpacing: -0.5,
		lineHeight: 40,
		marginBottom: 10 },
	heroSub: {
		fontSize: 15,
		lineHeight: 22,
		marginBottom: 28 },
	stepsList: {
		gap: 16,
		marginBottom: 24 },
	stepItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderRadius: 14,
		padding: 16,
		borderWidth: 1 },
	stepNumWrap: {
		width: 22,
		height: 22,
		borderRadius: 11,
		alignItems: "center",
		justifyContent: "center" },
	stepNum: { fontSize: 11, fontWeight: "700" },
	stepIcon: { marginRight: 0 },
	stepLabel: { fontSize: 14, fontWeight: "600", marginBottom: 2 },
	stepDesc: { fontSize: 12 },
	privacyNote: {
		flexDirection: "row",
		gap: 8,
		alignItems: "center",
		borderRadius: 10,
		padding: 12,
		borderWidth: 1,
		marginTop: 4 },
	privacyText: { fontSize: 12, flex: 1, lineHeight: 18 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 20,
		marginBottom: 24 },
	bottomBar: {
		paddingHorizontal: 24,
		paddingTop: 12 },
	primaryBtn: {
		borderRadius: 14,
		height: 52,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8 },
	primaryBtnText: {
		fontSize: 16,
		fontWeight: "700",
		color: "#fff",
		letterSpacing: 0.1 },
	secondaryBtn: {
		borderRadius: 14,
		height: 52,
		borderWidth: 1.5,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingHorizontal: 32 },
	secondaryBtnText: { fontSize: 16, fontWeight: "700" },
	errorText: { fontSize: 14, textAlign: "center", lineHeight: 20 },
	overlayActions: { flexDirection: "row", gap: 12, marginTop: 8 },
	backBtn: {
		width: 36,
		height: 36,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center" },
	successCircle: {
		width: 96,
		height: 96,
		borderRadius: 48,
		// Colour comes from the theme at the call site — a fixed pale green sat
		// as a bright patch on the dark background.
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 8 } });
