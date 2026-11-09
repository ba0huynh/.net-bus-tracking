import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet } from "react-native"; // Added ScrollView
import { useTheme } from "@/hooks/contexts/theme.context";
import ModalUI from "../ui/modal";
import Text from "../ui/text";
import View from "../ui/view";

interface DeleteAccountModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	onConfirm: () => void;
}

export default function DeleteAccountModal({
	visible,
	onVisibleChange,
	onConfirm,
}: DeleteAccountModalProps) {
	const { colors } = useTheme();
	const { t } = useTranslation();

	return (
		<ModalUI
			visible={visible}
			onVisibleChange={onVisibleChange}
			mode="fullscreen"
		>
			<View surface="background" style={styles.container}>
				{/* Scrollable Content Area */}
				<ScrollView
					showsVerticalScrollIndicator={false}
					contentContainerStyle={styles.scrollContent}
				>
					{/* Icon */}
					<View style={styles.iconWrapper} surface="transparent">
						<Text style={{ fontSize: 48 }}>⚠️</Text>
					</View>

					{/* Title */}
					<Text variant="heading" style={styles.title}>
						{t("screens.deleteAccount.title")}
					</Text>

					{/* Subtitle */}
					<Text variant="muted" style={styles.subtitle}>
						{t("screens.deleteAccount.subtitle")}
					</Text>

					{/* Divider */}
					<View style={[styles.divider, { backgroundColor: colors.surface }]} />

					{/* What gets deleted */}
					<View surface="surface" style={styles.section}>
						<Text variant="subheading" style={styles.sectionTitle}>
							{t("screens.deleteAccount.whatWillBeDeleted")}
						</Text>
						{(
							t("screens.deleteAccount.deletedItems", {
								returnObjects: true,
							}) as string[]
						).map((item) => (
							<View key={item} style={styles.bulletRow} surface="transparent">
								<Text variant="muted" style={styles.bullet}>
									•
								</Text>
								<Text variant="muted" style={styles.bulletText}>
									{item}
								</Text>
							</View>
						))}
					</View>

					{/* What gets retained */}
					<View
						surface="surface"
						style={[styles.section, styles.retainSection]}
					>
						<Text variant="subheading" style={styles.sectionTitle}>
							{t("screens.deleteAccount.whatWillBeRetained")}
						</Text>
						{(
							t("screens.deleteAccount.retainedItems", {
								returnObjects: true,
							}) as string[]
						).map((item) => (
							<View key={item} style={styles.bulletRow} surface="transparent">
								<Text variant="muted" style={styles.bullet}>
									•
								</Text>
								<Text variant="muted" style={styles.bulletText}>
									{item}
								</Text>
							</View>
						))}
					</View>

					<Text variant="caption" style={styles.grace}>
						{t("screens.deleteAccount.gracePeriod")}
					</Text>
				</ScrollView>

				{/* Action Buttons (Sticky at bottom) */}
				<View style={styles.footer} surface="transparent">
					<View style={styles.buttons} surface="transparent">
						<Pressable
							style={[
								styles.btn,
								styles.cancelBtn,
								{ borderColor: colors.textMuted },
							]}
							onPress={() => onVisibleChange(false)}
						>
							<Text variant="default">{t("screens.deleteAccount.cancel")}</Text>
						</Pressable>

						<Pressable
							style={[
								styles.btn,
								styles.confirmBtn,
								{ backgroundColor: "#DC2626" },
							]}
							onPress={onConfirm}
						>
							<Text
								style={{
									color: "#fff",
									fontSize: 16,
									fontFamily: "Nunito-SemiBold",
								}}
							>
								{t("screens.deleteAccount.confirm")}
							</Text>
						</Pressable>
					</View>
				</View>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	scrollContent: {
		paddingHorizontal: 24,
		paddingTop: 48,
		paddingBottom: 24,
	},
	iconWrapper: {
		alignItems: "center",
		marginBottom: 16,
	},
	title: {
		textAlign: "center",
		marginBottom: 8,
	},
	subtitle: {
		textAlign: "center",
		marginBottom: 24,
	},
	divider: {
		height: 1,
		marginBottom: 24,
	},
	section: {
		borderRadius: 16,
		padding: 16,
		marginBottom: 12,
		gap: 8,
	},
	retainSection: {
		marginBottom: 16,
	},
	sectionTitle: {
		marginBottom: 4,
	},
	bulletRow: {
		flexDirection: "row",
		gap: 8,
	},
	bullet: {
		lineHeight: 22,
	},
	bulletText: {
		flex: 1,
		lineHeight: 22,
	},
	grace: {
		textAlign: "center",
		marginBottom: 12,
		paddingHorizontal: 8,
	},
	footer: {
		paddingHorizontal: 24,
		paddingBottom: 32,
		paddingTop: 12,
	},
	buttons: {
		gap: 12,
	},
	btn: {
		height: 52,
		borderRadius: 14,
		alignItems: "center",
		justifyContent: "center",
	},
	cancelBtn: {
		borderWidth: 1.5,
	},
	confirmBtn: {},
});
