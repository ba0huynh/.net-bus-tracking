import { router } from "expo-router";
import {
	AlertTriangle,
	Clock,
	FileText,
	MapPin,
	Plus,
	Sparkles,
} from "lucide-react-native";
import { useState } from "react";
import { Linking, Pressable, StyleSheet } from "react-native";
import { VisibilityTypes } from "@/common/types/entity.type";
import CategorySelectSection from "@/components/category-select-section";
import FormField from "@/components/form-field";
import ImageManageSection from "@/components/image-manage-section";
import { ConfirmModal } from "@/components/modals/Confirm";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VisibilitySelectSection from "@/components/visibility-select-section";
import { SELLER_VERIFICATION_LAW_URL } from "@/constants/legal-links";
import Regex from "@/constants/regex";
import JobApplicationManageSection from "@/features/job/components/job-form/job-application-manage-section";
import type { JobAiDraft } from "@/features/job-ai/job-ai.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import type useJobAiView from "../job-ai-view.hook";
import useExamplePlaceholder from "./example-placeholder.hook";
import PlacesMapList from "./places-map-list";
import ShiftEditCard from "./shift-edit-card";

type Props = ReturnType<typeof useJobAiView> & { draft: JobAiDraft };

/**
 * Step 3: the draft, with every section of the job form (details, visibility,
 * places, pictures, categories, application settings) followed by its shifts —
 * each one editable here, so nothing has to be fixed after the job is posted.
 * The sections are the job form's own components.
 */
export default function ReviewStep({
	t,
	draft,
	attachments,
	isVerified,
	updateDraft,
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
}: Props) {
	const { colors } = useTheme();
	const { t: tJob } = useTranslate("comp:jobForm.");
	const { t: tShift } = useTranslate("view:shiftCreate.");
	const example = useExamplePlaceholder();
	// The draft starts public, so an unverified employer is told as soon as the
	// result shows, with the same popup as the job form.
	const [showVerifyNotice, setShowVerifyNotice] = useState(
		() => !isVerified && draft.visibility === VisibilityTypes.Public,
	);

	const contactInvalid =
		!!draft.contactNumber && !Regex.isPhoneVN(draft.contactNumber);
	const imageUris = draft.imageAttachmentIds.flatMap((id) => {
		const file = attachments.find((a) => a.id === id);
		return file ? [file.uri] : [];
	});

	/** The job form's rule: public needs a verified identity, and says so. */
	const handleVisibility = (visibility: JobAiDraft["visibility"]) => {
		const switchingToPublic =
			visibility === VisibilityTypes.Public &&
			draft.visibility !== VisibilityTypes.Public;
		setVisibility(visibility);
		if (switchingToPublic && !isVerified) setShowVerifyNotice(true);
	};

	return (
		<>
			<View
				surface="transparent"
				style={[styles.banner, { backgroundColor: colors.primarySubtle }]}
			>
				<Sparkles size={20} color={colors.primary} />
				<View surface="transparent" style={{ flex: 1 }}>
					<Text style={[styles.bannerTitle, { color: colors.text }]}>
						{t("reviewTitle")}
					</Text>
					<Text variant="muted" style={styles.bannerText}>
						{t("reviewSubtitle")}
					</Text>
				</View>
			</View>

			{draft.warnings.length > 0 && (
				<View
					surface="transparent"
					style={[
						styles.warnings,
						{
							borderColor: `${colors.warning}66`,
							backgroundColor: `${colors.warning}14`,
						},
					]}
				>
					<View surface="transparent" style={styles.warningsHead}>
						<AlertTriangle size={18} color={colors.warning} />
						<Text style={[styles.warningsTitle, { color: colors.text }]}>
							{t("checkTitle")}
						</Text>
					</View>
					{draft.warnings.map((warning) => (
						<Text
							key={warning}
							style={[styles.warning, { color: colors.text }]}
						>
							{`• ${warning}`}
						</Text>
					))}
				</View>
			)}

			{/* Job information */}
			<Section title={tJob("jobInfo")} Icon={FileText}>
				<FormField label={tJob("title.label")} required>
					<Input
						value={draft.title}
						onChangeText={(title) => updateDraft({ title })}
						placeholder={example(tJob("title.placeholder"))}
					/>
				</FormField>
				<FormField
					label={tJob("contactNumber.label")}
					errorMessage={
						contactInvalid ? tJob("errors.contactNumberInvalid") : undefined
					}
				>
					<Input
						value={draft.contactNumber ?? ""}
						onChangeText={(value) =>
							updateDraft({ contactNumber: value.trim() ? value : null })
						}
						keyboardType="phone-pad"
						placeholder={example(tJob("contactNumber.placeholder"))}
					/>
				</FormField>
				<FormField label={tJob("description.label")}>
					<Input
						textarea={6}
						maxRows={14}
						value={draft.description}
						onChangeText={(description) => updateDraft({ description })}
						placeholder={example(tJob("description.placeholder"))}
					/>
				</FormField>
			</Section>

			{/* Visibility */}
			<VisibilitySelectSection
				selectedVisibility={draft.visibility}
				onSelect={handleVisibility}
			/>

			{/* Places */}
			<Section
				title={t("placesSection", { count: draft.places.length })}
				Icon={MapPin}
			>
				{draft.places.length === 0 ? (
					<Text variant="muted" style={styles.note}>
						{t("noPlaces")}
					</Text>
				) : null}
				<PlacesMapList
					places={draft.places}
					t={t}
					onChange={updatePlace}
					onRemove={removePlace}
					onAddSaved={addPlace}
				/>
			</Section>

			{/* Pictures */}
			<ImageManageSection
				images={imageUris}
				onAdd={addJobImages}
				onDelete={removeJobImage}
				onMove={moveJobImage}
			/>

			{/* Categories */}
			<CategorySelectSection
				selectedCategories={draft.categories}
				onSelect={setCategories}
			/>

			{/* Application settings */}
			<JobApplicationManageSection
				allowApplication={draft.settings.allowApplication}
				approvalRequired={draft.settings.approvalRequired}
				requiresIdentityVerification={
					draft.settings.requiresIdentityVerification
				}
				requiresIdVisibilityConsent={draft.settings.requiresIdVisibilityConsent}
				requiresCheckIn={draft.settings.requiresCheckIn}
				onApplicationChange={updateSettings}
			/>

			{/* Shifts */}
			<Section
				title={t("shiftsSection", { count: draft.shifts.length })}
				Icon={Clock}
			>
				{draft.shifts.length === 0 ? (
					<Text variant="muted" style={styles.note}>
						{t("noShifts")}
					</Text>
				) : (
					<View surface="transparent" style={styles.list}>
						{draft.shifts.map((shift, index) => (
							<ShiftEditCard
								key={shift.id}
								shift={shift}
								index={index}
								places={draft.places}
								onChange={(patch) => updateShift(shift.id, patch)}
								onRemove={() => removeShift(shift.id)}
								onDuplicate={() => duplicateShift(shift.id)}
							/>
						))}
					</View>
				)}
				<Button variant="outline" onPress={addShift} icon={<Plus size={16} />}>
					{tShift("addShift")}
				</Button>
			</Section>

			<ConfirmModal
				visible={showVerifyNotice}
				title={tJob("verifyNotice.title")}
				description={tJob("verifyNotice.description")}
				confirmLabel={tJob("verifyNotice.verifyNow")}
				cancelLabel={tJob("verifyNotice.later")}
				onConfirm={() => {
					setShowVerifyNotice(false);
					router.push("/verification");
				}}
				onCancel={() => setShowVerifyNotice(false)}
			>
				{/* Why it is asked: the law behind it, one tap away. */}
				<Pressable
					accessibilityRole="link"
					onPress={() =>
						Linking.openURL(SELLER_VERIFICATION_LAW_URL).catch(() => {})
					}
				>
					<Text style={[styles.legalLink, { color: colors.primary }]}>
						{tJob("verifyNotice.legalLink")}
					</Text>
				</Pressable>
			</ConfirmModal>
		</>
	);
}

const styles = StyleSheet.create({
	banner: {
		flexDirection: "row",
		gap: 12,
		padding: 14,
		borderRadius: 16,
		alignItems: "flex-start",
	},
	bannerTitle: { fontSize: 16, fontWeight: "800" },
	bannerText: { fontSize: 14, lineHeight: 20, marginTop: 2 },
	warnings: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 6 },
	warningsHead: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginBottom: 2,
	},
	warningsTitle: { fontSize: 15, fontWeight: "700" },
	warning: { fontSize: 14, lineHeight: 20 },
	list: { gap: 12 },
	note: { marginBottom: 8 },
	legalLink: { fontSize: 14, textDecorationLine: "underline" },
});
