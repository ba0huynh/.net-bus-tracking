import { router } from "expo-router";
import {
	ChevronLeft,
	IdCard,
	MessageCircleMore,
	ShieldCheck,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ViewInstance } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import {
	Platform,
	Pressable,
	RefreshControl,
	type View as RNView,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ConfirmModal } from "@/components/modals/Confirm";
import LoadingScreen from "@/components/screens/Loading";
import Image from "@/components/ui/image";
import RenderHTML from "@/components/ui/RenderHTML";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import AdBanner from "@/features/ads/components/ad-banner";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import { useApplicationFormStore } from "@/views/application-form/application-form.store";
import { ApplyButton } from "./components/apply-button";
import { EmployerHeader } from "./components/employer-header";
import { HiddenBanner } from "./components/hidden-banner";
import { LocationCard } from "./components/location-card";
import { ShiftsSection } from "./components/shifts-section";
import useJobDetailWorkerView from "./job-detail-worker-view.hook";

const IMAGE_GAP = 12; // Spacing between multiple images

export default function JobDetailWorkerView() {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { isIOS } = usePlatform();
	const { isDesktop, width: windowWidth } = useResponsive();
	const multiImageWidth = isDesktop ? 360 : Math.min(windowWidth - 48, 520);
	const multiImageHeight = isDesktop ? 260 : 220;
	const snapInterval = multiImageWidth + IMAGE_GAP;
	const cardRef = useRef<ViewInstance>(null);
	const insets = useSafeAreaInsets();
	const {
		state: { auth },
	} = useAuth();
	const [contactOpen, setContactOpen] = useState(false);
	const {
		job,
		handleUnhide,
		isRefreshing,
		handleRefresh,
		handleApply,
		processShift,
		isShiftProcessing,
		formFields,
		formValues,
		formFiles,
		formErrors,
		isSubmitting,
		handleFieldChange,
		handleFieldFilesChange,
		handleSubmitForm,
		closeForm,
		showIdConsentConfirm,
		setShowIdConsentConfirm,
		handleConfirmIdConsent,
		showInstantApprovalConfirm,
		handleCancelInstantApproval,
		handleConfirmInstantApproval,
		reapplyNotice,
		handleDismissReapplyNotice,
		handleHideFromReapplyNotice,
	} = useJobDetailWorkerView();

	const isFormOpen = formFields.length > 0;

	// Mirrored on every render, handlers included, so the form page never calls
	// a closure from a render that has since moved on.
	useEffect(() => {
		useApplicationFormStore.setState({
			jobId: job?.id,
			jobTitle: job?.title,
			fields: formFields,
			values: formValues,
			files: formFiles,
			errors: formErrors,
			isSubmitting,
			onFieldChange: handleFieldChange,
			onFieldFilesChange: handleFieldFilesChange,
			onSubmit: handleSubmitForm,
			onClose: closeForm,
		});
	});

	/**
	 * The form page follows the form: pushed when one opens, popped when it
	 * empties — which is how a submit, a refusal and the close control all end.
	 *
	 * Popped only while the page is still mounted. A swipe back has already
	 * removed it and reports the abandonment through `onClose`, and popping again
	 * then would take the worker off this job as well.
	 */
	const onLoadMoreShiftsRef = useRef<(() => void) | null>(null);

	const handleScroll = (event: any) => {
		const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
		const isCloseToBottom =
			layoutMeasurement.height + contentOffset.y >= contentSize.height - 600;
		if (isCloseToBottom) {
			onLoadMoreShiftsRef.current?.();
		}
	};

	const wasFormOpen = useRef(false);
	useEffect(() => {
		if (isFormOpen && !wasFormOpen.current && job) {
			router.push(`/job/${job.id}/apply` as any);
		}
		if (
			!isFormOpen &&
			wasFormOpen.current &&
			useApplicationFormStore.getState().isPageMounted
		) {
			router.back();
		}
		wasFormOpen.current = isFormOpen;
	}, [isFormOpen, job?.id]);

	if (!job) return <LoadingScreen />;

	const requiresIdentityVerification = job.requiresIdentityVerification;
	const requiresIdVisibilityConsent = job.requiresIdVisibilityConsent ?? false;
	const isSingleImage = job.images.length === 1;

	return (
		<View style={styles.container}>
			<ScrollView
				style={[styles.scrollView, { paddingTop: isIOS ? 0 : insets.top }]}
				contentContainerStyle={[
					styles.scrollContent,
					{ paddingBottom: insets.bottom + 96 },
				]}
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
						colors={[colors.primary]}
					/>
				}
			>
				<View surface="transparent" style={styles.wideWrap}>
					{isDesktop && (
						<View surface="transparent" style={styles.desktopTopBar}>
							<Pressable
								onPress={() =>
									router.canGoBack() ? router.back() : router.replace("/")
								}
								accessibilityRole="button"
								accessibilityLabel={t("common.back", {
									defaultValue: "Quay lại",
								})}
								style={styles.backBtn}
							>
								<ChevronLeft size={24} color={colors.primary} />
							</Pressable>
							<View surface="transparent" style={{ flex: 1 }} />
							{job.employer?.id && auth?.user.id !== job?.employer.id && (
								<TouchableOpacity
									onPress={() => setContactOpen(true)}
									activeOpacity={0.7}
									accessibilityRole="button"
									style={[
										styles.contactPill,
										{ backgroundColor: colors.primarySubtle },
									]}
								>
									<MessageCircleMore size={14} color={colors.primary} />
									<Text
										style={[styles.contactPillText, { color: colors.primary }]}
									>
										{t("jobCard.contact", { defaultValue: "Liên hệ" })}
									</Text>
								</TouchableOpacity>
							)}
						</View>
					)}

					{/* Outside the capture container on purpose: it is a note to this
	            worker about their own feed, not part of the shared job card. */}
					<HiddenBanner hidden={job.hidden} onUnhide={handleUnhide} />

					<View
						surface="transparent"
						ref={cardRef}
						collapsable={false}
						style={[
							styles.captureContainer,
							isDesktop && styles.captureContainerDesktop,
							{ backgroundColor: colors.background },
						]}
					>
						{/* Employer + job title */}
						<View surface="transparent">
							<EmployerHeader
								job={job}
								cardRef={cardRef}
								contactOpen={contactOpen}
								onContactOpenChange={setContactOpen}
							/>

							{/* The employer and the job are two different subjects sharing one
	                block; without a line between them the title reads as another
	                row of the employer's details. */}
							<View
								surface="transparent"
								style={[
									styles.headerDivider,
									{ backgroundColor: colors.border },
								]}
							/>

							{job.title && (
								<Text style={[styles.jobTitle, { color: colors.text }]}>
									{job.title}
								</Text>
							)}

							{(requiresIdentityVerification ||
								requiresIdVisibilityConsent) && (
								<View surface="transparent" style={styles.requirementRow}>
									{requiresIdentityVerification && (
										<View
											surface="transparent"
											style={[
												styles.requirementBadge,
												{ backgroundColor: colors.warning + "1A" },
											]}
										>
											<ShieldCheck size={13} color={colors.warning} />
											<Text
												style={[
													styles.requirementBadgeText,
													{ color: colors.warning },
												]}
											>
												{t("jobCard.requirement.idVerification")}
											</Text>
										</View>
									)}
									{requiresIdVisibilityConsent && (
										<View
											surface="transparent"
											style={[
												styles.requirementBadge,
												{ backgroundColor: colors.primary + "1A" },
											]}
										>
											<IdCard size={13} color={colors.primary} />
											<Text
												style={[
													styles.requirementBadgeText,
													{ color: colors.primary },
												]}
											>
												{t("jobCard.requirement.idConsent")}
											</Text>
										</View>
									)}
								</View>
							)}
						</View>

						{/* Images */}
						{job.images.length > 0 &&
							(isSingleImage ? (
								<View
									surface="transparent"
									style={[
										styles.singleImageContainer,
										isDesktop && [
											styles.singleImageContainerDesktop,
											{ borderColor: colors.border },
										],
									]}
								>
									<Image
										enablePreview
										source={job.images[0]}
										style={[
											styles.singleJobImage,
											isDesktop && styles.singleJobImageDesktop,
										]}
										contentFit="cover"
									/>
								</View>
							) : (
								<ScrollView
									horizontal
									decelerationRate="fast"
									snapToInterval={snapInterval}
									snapToAlignment="start"
									showsHorizontalScrollIndicator={isDesktop}
									contentContainerStyle={[
										styles.multiImageContentContainer,
										isDesktop && styles.multiImageContentContainerDesktop,
									]}
									style={[
										styles.imagesBlock,
										isDesktop && styles.imagesBlockDesktop,
									]}
								>
									{job.images.map((image, index) => (
										<Image
											key={index}
											enablePreview
											previewImages={job.images}
											source={image}
											style={[
												styles.multiJobImage,
												{
													width: multiImageWidth,
													height: multiImageHeight,
												},
												isDesktop && {
													borderWidth: 1,
													borderColor: colors.border,
												},
											]}
											contentFit="cover"
										/>
									))}
								</ScrollView>
							))}

						{/* Description */}
						{job.description && (
							<View surface="transparent">
								<RenderHTML html={job.description} />
							</View>
						)}

						{/* Reaching the employer is the contact pill in the header above. */}
						<LocationCard fullPlace={job.place ?? undefined} />
					</View>

					<ShiftsSection
						job={job}
						onApply={handleApply}
						onProcessShift={processShift}
						isShiftProcessing={isShiftProcessing}
					/>

					{/* Last thing in the scroll, after everything the worker reads to
	            decide. Margin on both sides keeps it clear of the shift buttons
	            above and the fixed apply bar below: an ad right beside a button is
	            how accidental clicks, and invalid-traffic strikes, happen. It
	            renders nothing until it has an ad to show. */}
					<AdBanner style={styles.ad} />
				</View>
			</ScrollView>

			<ApplyButton job={job} onApply={handleApply} />

			{/* Consent to share the ID card with the employer */}
			{showIdConsentConfirm && (
				<ConfirmModal
					visible={showIdConsentConfirm}
					title={t("screens.jobDetail.idVisibilityConsentTitle")}
					description={t("screens.jobDetail.idVisibilityConsentDescription")}
					confirmLabel={t("common.agree")}
					cancelLabel={t("common.cancel")}
					onCancel={() => setShowIdConsentConfirm(false)}
					onConfirm={handleConfirmIdConsent}
				/>
			)}

			{/* Re-applied after an exit. The employer gets no fresh alert for it, so
          this says who has to move next — and offers to put the listing away
          for anyone who would rather not keep seeing it meanwhile. */}
			{reapplyNotice && (
				<ConfirmModal
					visible={!!reapplyNotice}
					title={t("screens.jobDetail.reapplyNoticeTitle")}
					description={t(
						reapplyNotice.shiftId
							? "screens.jobDetail.reapplyNoticeShiftDescription"
							: "screens.jobDetail.reapplyNoticeJobDescription",
					)}
					confirmLabel={t(
						reapplyNotice.shiftId
							? "screens.jobDetail.reapplyNoticeHideShift"
							: "screens.jobDetail.reapplyNoticeHideJob",
					)}
					cancelLabel={t("screens.jobDetail.reapplyNoticeDismiss")}
					onCancel={handleDismissReapplyNotice}
					onConfirm={handleHideFromReapplyNotice}
				/>
			)}

			{/* Joining a shift without employer approval */}
			{showInstantApprovalConfirm && (
				<ConfirmModal
					visible={showInstantApprovalConfirm}
					title={t("screens.jobDetail.instantApprovalTitle")}
					description={t("screens.jobDetail.instantApprovalDescription")}
					confirmLabel={t("screens.jobDetail.instantApprovalConfirm")}
					cancelLabel={t("common.cancel")}
					onCancel={handleCancelInstantApproval}
					onConfirm={handleConfirmInstantApproval}
				/>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	scrollView: { flex: 1 },
	desktopTopBar: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingTop: 12,
		paddingBottom: 4,
	},
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	contactPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 999,
	},
	contactPillText: { fontSize: 13, fontWeight: "600" },
	// The calendar's rhythm: 16 at the sides, 14 between blocks.
	scrollContent: { paddingHorizontal: 16, gap: 14 },
	wideWrap: {
		width: "100%",
		maxWidth: Platform.OS === "web" ? 760 : undefined,
		alignSelf: "center",
		gap: 14,
	},
	// Bled back out to the screen edge and padded in again, so the shared image
	// gets the same margins round its cards as the screen does.
	captureContainer: {
		position: "relative",
		marginHorizontal: -16,
		paddingHorizontal: 16,
		paddingVertical: 12,
		gap: 14,
	},
	captureContainerDesktop: {
		marginHorizontal: 0,
		paddingHorizontal: 0,
		paddingVertical: 4,
	},
	ad: { marginVertical: 16 },

	headerDivider: {
		height: StyleSheet.hairlineWidth,
		marginTop: 4,
		marginBottom: 12,
	},
	jobTitle: {
		fontSize: 22,
		fontWeight: "800",
		letterSpacing: -0.3,
	},
	requirementRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 6,
		marginTop: 10,
	},
	requirementBadge: {
		// Icon beside the label, as on the job card. The text stays the full
		// sentence here: this is the screen where someone decides whether to
		// apply, and it has the width for it.
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 999,
	},
	requirementBadgeText: {
		fontSize: 12,
		fontWeight: "700",
	},
	singleImageContainer: {
		width: "100%",
		borderRadius: 16,
		overflow: "hidden",
	},
	singleImageContainerDesktop: {
		borderWidth: 1,
		borderColor: "rgba(255, 255, 255, 0.08)",
	},
	singleJobImage: {
		width: "100%",
		height: 220,
		borderRadius: 16,
	},
	singleJobImageDesktop: {
		height: 380,
		maxHeight: 440,
		borderRadius: 16,
	},
	// Out to the screen edge so the next image peeks in from the side.
	imagesBlock: {
		marginHorizontal: -16,
		flexGrow: 0,
	},
	imagesBlockDesktop: {
		marginHorizontal: 0,
	},
	multiImageContentContainer: {
		paddingHorizontal: 16, // First image lines up with the cards above and below
	},
	multiImageContentContainerDesktop: {
		paddingHorizontal: 0,
	},
	multiJobImage: {
		borderRadius: 16,
		marginRight: IMAGE_GAP, // Creates uniform interior spacing without shifting margins out of bounds
	},
});
