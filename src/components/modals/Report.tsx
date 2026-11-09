import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	TextInput,
} from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import ReportService from "@/services/Report";
import UserService from "@/services/user.service";
import ModalUI from "../ui/modal";

const REPORT_TYPES = [
	{ id: "spam", labelKey: "screens.report.types.spam" },
	{ id: "harassment", labelKey: "screens.report.types.harassment" },
	{ id: "inappropriate", labelKey: "screens.report.types.inappropriate" },
	{ id: "misinformation", labelKey: "screens.report.types.misinformation" },
	{ id: "fraud", labelKey: "screens.report.types.fraud" },
	{
		id: "childEndangerment",
		labelKey: "screens.report.types.childEndangerment",
	},
	{ id: "other", labelKey: "screens.report.types.other" },
];

interface ReportModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	reportUserId: string;
	/** Set when the report is opened from a job: the report is about that job. */
	jobId?: string;
	onSubmit?: (report?: {
		isBlocked?: boolean;
		isMuted?: boolean;
	}) => Promise<void>;
}

const ReportModal = ({
	visible,
	onVisibleChange,
	reportUserId,
	jobId,
	onSubmit,
}: ReportModalProps) => {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();
	const [step, setStep] = useState<"type" | "description" | "action">("type");
	const [selectedType, setSelectedType] = useState<string | null>(null);
	const [description, setDescription] = useState("");
	const [loading, setLoading] = useState(false);
	const [actionLoading, setActionLoading] = useState<"mute" | "block" | null>(
		null,
	);
	const {
		showAuthModal,
		state: { auth, isLoading: isPending },
	} = useAuth();

	const reset = () => {
		setStep("type");
		setSelectedType(null);
		setDescription("");
		setActionLoading(null);
	};

	const handleClose = () => {
		onVisibleChange(false);
		setTimeout(reset, 300);
	};

	const handleSelectType = (id: string) => {
		setSelectedType(id);
		setStep("description");
	};

	const handleSubmit = async () => {
		if (!selectedType || !description.trim()) return;
		if (!auth) return showAuthModal();
		setLoading(true);
		await ReportService.sendReport({
			reportUser: reportUserId,
			jobId,
			text: description.trim(),
			type: selectedType,
			token: auth.session.token,
		});
		setLoading(false);
		setStep("action");
	};

	const handleMute = async () => {
		if (!auth) return showAuthModal();
		setActionLoading("mute");
		await UserService.handleRelationship({
			token: auth.session.token,
			userId: reportUserId,
			isMuted: true,
		});
		await onSubmit?.({ isMuted: true });
		setActionLoading(null);
		handleClose();
	};

	const handleBlock = async () => {
		if (!auth) return showAuthModal();
		setActionLoading("block");
		await UserService.handleRelationship({
			token: auth.session.token,
			userId: reportUserId,
			isBlocked: true,
		});
		await onSubmit?.({ isBlocked: true });
		setActionLoading(null);
		handleClose();
	};

	return (
		<ModalUI
			visible={visible}
			onVisibleChange={handleClose}
			mode="bottom-sheet"
		>
			{step === "action" ? (
				<View surface="transparent" style={styles.actionContainer}>
					<View
						surface="transparent"
						style={[
							styles.successBadge,
							{ backgroundColor: colors.successSubtle },
						]}
					>
						<Text style={[styles.successIcon, { color: colors.success }]}>
							✓
						</Text>
					</View>
					<Text style={[styles.actionTitle, { color: colors.text }]}>
						{t("screens.report.successTitle")}
					</Text>
					<Text variant="muted" style={styles.actionSubtitle}>
						{t("screens.report.successMessage")}
					</Text>

					<View surface="transparent" style={styles.actionButtons}>
						<Pressable
							style={({ pressed }) => [
								styles.actionButton,
								{
									backgroundColor: colors.surface,
									borderColor: colors.border,
									borderWidth: 1,
								},
								pressed && styles.actionButtonPressed,
								actionLoading === "mute" && styles.actionButtonDisabled,
							]}
							onPress={handleMute}
							disabled={actionLoading !== null}
						>
							{actionLoading === "mute" ? (
								<ActivityIndicator color={colors.text} />
							) : (
								<>
									<Text style={styles.actionButtonIcon}>🔇</Text>
									<Text style={[styles.actionBtnLabel, { color: colors.text }]}>
										{t("screens.report.mute")}
									</Text>
									<Text variant="caption" style={styles.actionButtonDesc}>
										{t("screens.report.muteDesc")}
									</Text>
								</>
							)}
						</Pressable>

						<Pressable
							style={({ pressed }) => [
								styles.actionButton,
								{ backgroundColor: colors.text },
								pressed && styles.actionButtonPressed,
								actionLoading === "block" && styles.actionButtonDisabled,
							]}
							onPress={handleBlock}
							disabled={actionLoading !== null}
						>
							{actionLoading === "block" ? (
								<ActivityIndicator color="#fff" />
							) : (
								<>
									<Text style={styles.actionButtonIcon}>🚫</Text>
									<Text style={styles.invertedBtnLabel}>
										{t("screens.report.block")}
									</Text>
									<Text style={styles.invertedBtnDesc}>
										{t("screens.report.blockDesc")}
									</Text>
								</>
							)}
						</Pressable>
					</View>

					<Pressable
						style={styles.skipButton}
						onPress={handleClose}
						disabled={actionLoading !== null}
					>
						<Text variant="muted">{t("screens.report.skip")}</Text>
					</Pressable>
				</View>
			) : (
				<View surface="transparent" style={styles.container}>
					{/* ── Header ── */}
					<View surface="transparent" style={styles.header}>
						{step === "description" && (
							<Pressable
								onPress={() => setStep("type")}
								style={styles.backButton}
							>
								<Text variant="muted" style={styles.backText}>
									{t("screens.report.back")}
								</Text>
							</Pressable>
						)}
						<Text style={[styles.title, { color: colors.text }]}>
							{step === "type"
								? t("screens.report.reportTitle")
								: t("screens.report.describeIssue")}
						</Text>
						<Text variant="muted">
							{step === "type"
								? t("screens.report.whatToReport")
								: `${t("screens.report.reportingLabel")}${t(REPORT_TYPES.find((r) => r.id === selectedType)?.labelKey || "")}`}
						</Text>
					</View>

					{/* ── Step 1: Type Selection ── */}
					{step === "type" && (
						<ScrollView
							style={styles.typeList}
							showsVerticalScrollIndicator={false}
						>
							{REPORT_TYPES.map((type, index) => (
								<Pressable
									key={type.id}
									style={({ pressed }) => [
										styles.typeItem,
										{ borderBottomColor: colors.border },
										index === REPORT_TYPES.length - 1 && styles.typeItemLast,
										pressed && { backgroundColor: colors.surface },
									]}
									onPress={() => handleSelectType(type.id)}
								>
									<Text style={[styles.typeLabel, { color: colors.text }]}>
										{t(type.labelKey)}
									</Text>
									<Text variant="muted" style={styles.typeChevron}>
										›
									</Text>
								</Pressable>
							))}
						</ScrollView>
					)}

					{/* ── Step 2: Description ── */}
					{step === "description" && (
						<View surface="transparent" style={styles.descriptionContainer}>
							<TextInput
								style={[
									styles.textInput,
									{
										backgroundColor: isDark ? colors.surface : "#ffffff",
										borderColor: colors.border,
										color: colors.text,
									},
								]}
								placeholder={t("screens.report.placeholder")}
								placeholderTextColor={colors.textMuted}
								multiline
								maxLength={500}
								value={description}
								onChangeText={setDescription}
								autoFocus
								textAlignVertical="top"
							/>
							<Text variant="caption" style={styles.charCount}>
								{description.length}/500
							</Text>

							<Pressable
								style={[
									styles.submitButton,
									{ backgroundColor: colors.danger },
									(!description.trim() || loading) && {
										backgroundColor: colors.danger + "88",
									},
								]}
								onPress={handleSubmit}
								disabled={!description.trim() || loading}
							>
								{loading ? (
									<ActivityIndicator color="#fff" />
								) : (
									<Text style={styles.submitButtonText}>
										{t("screens.report.submitReport")}
									</Text>
								)}
							</Pressable>
						</View>
					)}
				</View>
			)}
		</ModalUI>
	);
};

export default ReportModal;

const styles = StyleSheet.create({
	container: {
		paddingHorizontal: 20,
		paddingVertical: 16,
	},
	header: { marginBottom: 16 },
	backButton: { marginBottom: 8 },
	backText: { fontSize: 14 },
	title: { fontSize: 20, fontWeight: "700", marginBottom: 4 },
	typeList: { maxHeight: 360 },
	typeItem: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 16,
		borderBottomWidth: 1,
	},
	typeItemLast: { borderBottomWidth: 0 },
	typeLabel: { fontSize: 16, fontWeight: "500" },
	typeChevron: { fontSize: 20 },
	descriptionContainer: { gap: 12 },
	textInput: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 14,
		fontSize: 15,
		height: 160,
	},
	charCount: { textAlign: "right", marginTop: -4 },
	submitButton: {
		borderRadius: 12,
		paddingVertical: 14,
		alignItems: "center",
		marginTop: 4,
	},
	submitButtonText: { color: "#fff", fontSize: 16, fontWeight: "600" },

	// ── Action Step ──
	actionContainer: {
		alignItems: "center",

		paddingHorizontal: 20,
		paddingVertical: 16,
		gap: 8,
	},
	successBadge: {
		width: 56,
		height: 56,
		borderRadius: 28,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 4,
	},
	successIcon: { fontSize: 24 },
	actionTitle: { fontSize: 20, fontWeight: "700" },
	actionSubtitle: { textAlign: "center", lineHeight: 22, marginBottom: 8 },
	actionButtons: {
		flexDirection: "row",
		gap: 12,
		width: "100%",
		marginTop: 4,
	},
	actionButton: {
		flex: 1,
		borderRadius: 14,
		paddingVertical: 16,
		paddingHorizontal: 12,
		alignItems: "center",
		gap: 4,
		minHeight: 100,
		justifyContent: "center",
	},
	actionButtonPressed: { opacity: 0.85 },
	actionButtonDisabled: { opacity: 0.6 },
	actionButtonIcon: { fontSize: 24, marginBottom: 2 },
	actionButtonDesc: { textAlign: "center", lineHeight: 15 },
	actionBtnLabel: { fontSize: 15, fontWeight: "600" },
	invertedBtnLabel: { fontSize: 15, fontWeight: "600", color: "#fff" },
	invertedBtnDesc: {
		fontSize: 11,
		color: "#9CA3AF",
		textAlign: "center",
		lineHeight: 15,
	},
	skipButton: { paddingVertical: 10, paddingHorizontal: 24, marginTop: 4 },
});
