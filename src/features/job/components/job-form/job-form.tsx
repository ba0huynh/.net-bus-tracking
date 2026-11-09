import { router } from "expo-router";
import { FileText } from "lucide-react-native";
import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BottomStickyContainer from "@/components/bottom-sticky-container";
import CategorySelectSection from "@/components/category-select-section";
import FormField from "@/components/form-field";
import ImageManageSection from "@/components/image-manage-section";
import { ConfirmModal } from "@/components/modals/Confirm";
import PlaceSelectSection from "@/components/place-select-section";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VisibilitySelectSection from "@/components/visibility-select-section";
import { SELLER_VERIFICATION_LAW_URL } from "@/constants/legal-links";
import JobApplicationManageSection from "@/features/job/components/job-form/job-application-manage-section";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useJobForm from "./job-form.hook";
import type { JobFormProps } from "./job-form.type";

export default function JobForm(props: JobFormProps) {
	const { t } = useTranslate("comp:jobForm.");
	const [footerHeight, setFooterHeight] = useState(0);
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const {
		form,
		handleChange,
		handleVisibilityChange,
		isSubmiting,
		handleSubmit,
		isEdit,
		isDirty,
		errors,
		reset,
		showNoPlaceConfirm,
		handlePlaceConfirm,
		showVerifyNoticeModal,
		handleVerifyConfirm,
		handleVerifyCancel,
	} = useJobForm(props);
	const { isIOS } = usePlatform();
	// Always there once there is something to save; scrolling no longer hides it.
	const footerVisible = isDirty;

	return (
		<View style={styles.container}>
			<ScrollView
				contentContainerStyle={[
					styles.scrollContent,
					{
						paddingBottom: (footerVisible ? footerHeight : 16) + insets.bottom,
						paddingTop: 16 + (isIOS ? 0 : insets.top),
					},
				]}
			>
				{props.children}

				{/* Job Information */}
				<Section title={t("jobInfo")} Icon={FileText}>
					<FormField label={t("title.label")} errorMessage={errors.title}>
						<Input
							value={form.title ?? ""}
							onChangeText={(title) => handleChange("title", title)}
							placeholder={t("title.placeholder")}
						/>
					</FormField>

					<FormField
						label={t("contactNumber.label")}
						errorMessage={errors.contactNumber}
					>
						<Input
							value={form.contactNumber ?? ""}
							onChangeText={(contactNumber) =>
								handleChange("contactNumber", contactNumber)
							}
							placeholder={t("contactNumber.placeholder")}
							keyboardType="phone-pad"
						/>
					</FormField>

					<FormField
						label={t("description.label")}
						errorMessage={errors.description}
					>
						<Input
							value={form.description ?? ""}
							onChangeText={(description) =>
								handleChange("description", description)
							}
							placeholder={t("description.placeholder")}
							textarea={6}
							maxRows={14}
						/>
					</FormField>
				</Section>

				{/* Visibility Section */}

				<VisibilitySelectSection
					selectedVisibility={form.visibility ?? undefined}
					onSelect={handleVisibilityChange}
				/>

				{/* Location Section */}
				<PlaceSelectSection
					selectedInit={form.placeId}
					selectedIds={form.placeIds ?? (form.placeId ? [form.placeId] : [])}
					onSelectPlaces={(selectedPlaces) => {
						const ids = selectedPlaces.map((p) => p.id);
						handleChange("placeIds", ids);
						handleChange("placeId", ids[0] ?? null);
					}}
				/>

				{/* Images Section */}
				<ImageManageSection
					onDelete={(index) =>
						handleChange(
							"images",
							form.images.filter((i, idx) => idx !== index),
						)
					}
					images={form.images.map((i) => ("url" in i ? i.url : i.uri))}
					onAdd={(images) => handleChange("images", form.images.concat(images))}
					onMove={(from, to) => {
						const next = [...form.images];
						const [moved] = next.splice(from, 1);
						next.splice(to, 0, moved);
						handleChange("images", next);
					}}
				/>

				{/* Categories Section */}
				<CategorySelectSection
					selectedCategories={form.categories}
					onSelect={(categories) => handleChange("categories", categories)}
				/>
				{/* Application Settings Section */}
				<JobApplicationManageSection
					allowApplication={!!form.allowApplication}
					approvalRequired={!!form.approvalRequired}
					requiresIdentityVerification={!!form.requiresIdentityVerification}
					requiresIdVisibilityConsent={!!form.requiresIdVisibilityConsent}
					requiresCheckIn={!!form.requiresCheckIn}
					onApplicationChange={(key, value) => handleChange(key, value)}
				/>
				{props.footer}
			</ScrollView>
			<BottomStickyContainer
				onHeightChange={setFooterHeight}
				visible={footerVisible}
				handlePadding={false}
				// Stays at the bottom, behind the keyboard: riding on top of it, the
				// save bar covered the description being written.
				liftWithKeyboard={false}
			>
				<View surface="transparent" style={styles.buttonRow}>
					<Button
						onPress={() => (isEdit ? reset() : router.back())}
						variant="outline"
						style={styles.actionBtn}
					>
						{isEdit ? t("common:reset") : t("common:back")}
					</Button>
					<Button
						onPress={() => handleSubmit()}
						loading={isSubmiting}
						style={styles.actionBtn}
					>
						{isEdit ? t("common:save") : t("common:create")}
					</Button>
				</View>
			</BottomStickyContainer>
			<ConfirmModal
				visible={showNoPlaceConfirm}
				title={t("noLocation.title")}
				description={t("noLocation.description")}
				confirmLabel={t("common:continue")}
				cancelLabel={t("common:cancel")}
				onConfirm={() => handlePlaceConfirm("confirm")}
				onCancel={() => handlePlaceConfirm("cancel")}
			/>
			<ConfirmModal
				visible={showVerifyNoticeModal}
				title={t("verifyNotice.title")}
				description={t("verifyNotice.description")}
				confirmLabel={t("verifyNotice.verifyNow")}
				cancelLabel={t("verifyNotice.later")}
				onConfirm={handleVerifyConfirm}
				onCancel={handleVerifyCancel}
			>
				{/* Why it is asked: the law behind it, one tap away. */}
				<Pressable
					accessibilityRole="link"
					onPress={() =>
						Linking.openURL(SELLER_VERIFICATION_LAW_URL).catch(() => {})
					}
				>
					<Text style={[styles.legalLink, { color: colors.primary }]}>
						{t("verifyNotice.legalLink")}
					</Text>
				</Pressable>
			</ConfirmModal>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	scrollContent: {
		padding: 16,
		gap: 24,
	},

	legalLink: {
		fontSize: 14,
		textDecorationLine: "underline",
	},
	buttonRow: {
		flexDirection: "row",
		gap: 12,
		width: "100%",
	},
	actionBtn: {
		flex: 1,
	},
});
