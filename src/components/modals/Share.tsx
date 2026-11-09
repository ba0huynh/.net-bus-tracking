import {
	ChevronRight,
	Copy,
	ImageIcon,
	LinkIcon,
	Share2,
	X,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, TouchableOpacity } from "react-native";
import { shadow } from "@/common/styles/shadow";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import ModalUI from "../ui/modal";

interface ShareModalProps {
	visible: boolean;
	onClose: () => void;
	onShareLink: () => void;
	onCaptureImage: () => void;
	onCopyImage: () => void;
	isCapturing: boolean;
}

const ShareModal = ({
	visible,
	onClose,
	onShareLink,
	onCaptureImage,
	onCopyImage,
	isCapturing,
}: ShareModalProps) => {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();

	const handleShareLink = () => {
		onClose();
		setTimeout(() => onShareLink(), 300);
	};

	const handleCaptureImage = () => {
		onClose();
		setTimeout(() => onCaptureImage(), 300);
		onCaptureImage();
	};

	const handleCopyImage = () => {
		onClose();
		setTimeout(() => onCopyImage(), 300);
	};

	return (
		<ModalUI visible={visible} onVisibleChange={onClose}>
			<View surface="surface" style={styles.container}>
				{/* Modal Header */}
				<View surface="transparent" style={styles.header}>
					<View surface="transparent" style={styles.headerLeft}>
						<View
							surface="transparent"
							style={[
								styles.iconContainer,
								{ backgroundColor: isDark ? colors.primary + "20" : "#EFF6FF" },
							]}
						>
							<Share2 size={20} color={colors.primary} />
						</View>
						<Text variant="heading" style={styles.title}>
							{t("screens.shareModal.title")}
						</Text>
					</View>
					<TouchableOpacity
						style={styles.closeButton}
						onPress={onClose}
						disabled={isCapturing}
					>
						<X size={20} color={colors.textMuted} />
					</TouchableOpacity>
				</View>

				{/* Share Options */}
				<View surface="transparent" style={styles.optionsContainer}>
					{/* Share Link Option */}
					<TouchableOpacity
						style={[
							styles.option,
							{ backgroundColor: isDark ? colors.border + "30" : "#F9FAFB" },
						]}
						onPress={handleShareLink}
						disabled={isCapturing}
					>
						<View
							surface="surface"
							style={[
								styles.optionIcon,
								{ borderColor: colors.border, borderWidth: isDark ? 1 : 0 },
							]}
						>
							<LinkIcon size={24} color={isDark ? colors.primary : "#2563EB"} />
						</View>
						<View surface="transparent" style={styles.optionContent}>
							<Text style={styles.optionTitle}>
								{t("screens.shareModal.shareLink")}
							</Text>
							<Text variant="muted" style={styles.optionDescription}>
								{t("screens.shareModal.shareLinkDescription")}
							</Text>
						</View>
						<ChevronRight size={20} color={colors.textMuted} />
					</TouchableOpacity>

					{/* Copy Image to Clipboard Option */}
					<TouchableOpacity
						style={[
							styles.option,
							{ backgroundColor: isDark ? colors.border + "30" : "#F9FAFB" },
						]}
						onPress={handleCopyImage}
						disabled={isCapturing}
					>
						<View
							surface="surface"
							style={[
								styles.optionIcon,
								{ borderColor: colors.border, borderWidth: isDark ? 1 : 0 },
							]}
						>
							<Copy size={24} color="#8B5CF6" />
						</View>
						<View surface="transparent" style={styles.optionContent}>
							<Text style={styles.optionTitle}>
								{t("screens.shareModal.copyImage")}
							</Text>
							<Text variant="muted" style={styles.optionDescription}>
								{t("screens.shareModal.copyImageDescription")}
							</Text>
						</View>
						{isCapturing ? (
							<ActivityIndicator size="small" color="#8B5CF6" />
						) : (
							<ChevronRight size={20} color={colors.textMuted} />
						)}
					</TouchableOpacity>

					{/* Share as Image Option */}
					<TouchableOpacity
						style={[
							styles.option,
							{ backgroundColor: isDark ? colors.border + "30" : "#F9FAFB" },
						]}
						onPress={handleCaptureImage}
						disabled={isCapturing}
					>
						<View
							surface="surface"
							style={[
								styles.optionIcon,
								{ borderColor: colors.border, borderWidth: isDark ? 1 : 0 },
							]}
						>
							<ImageIcon size={24} color="#10B981" />
						</View>
						<View surface="transparent" style={styles.optionContent}>
							<Text style={styles.optionTitle}>
								{t("screens.shareModal.shareAsImage")}
							</Text>
							<Text variant="muted" style={styles.optionDescription}>
								{t("screens.shareModal.shareAsImageDescription")}
							</Text>
						</View>
						{isCapturing ? (
							<ActivityIndicator size="small" color="#10B981" />
						) : (
							<ChevronRight size={20} color={colors.textMuted} />
						)}
					</TouchableOpacity>
				</View>

				{/* Cancel Button */}
				<TouchableOpacity
					style={[
						styles.cancelButton,
						{ backgroundColor: isDark ? colors.border : "#F3F4F6" },
					]}
					onPress={onClose}
					disabled={isCapturing}
				>
					<Text style={[styles.cancelButtonText, { color: colors.textMuted }]}>
						{t("screens.shareModal.cancel")}
					</Text>
				</TouchableOpacity>
			</View>
		</ModalUI>
	);
};

const styles = StyleSheet.create({
	container: {
		padding: 24,
		borderTopLeftRadius: 24,
		borderTopRightRadius: 24,
	},
	header: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginBottom: 24,
	},
	headerLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		flex: 1,
	},
	iconContainer: {
		width: 40,
		height: 40,
		borderRadius: 20,
		justifyContent: "center",
		alignItems: "center",
	},
	title: {
		fontSize: 18,
	},
	closeButton: {
		width: 32,
		height: 32,
		borderRadius: 16,
		justifyContent: "center",
		alignItems: "center",
	},
	optionsContainer: {
		gap: 12,
		marginBottom: 24,
	},
	option: {
		flexDirection: "row",
		alignItems: "center",
		padding: 16,
		borderRadius: 16,
		gap: 12,
	},
	optionIcon: {
		width: 48,
		height: 48,
		borderRadius: 24,
		justifyContent: "center",
		alignItems: "center",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.05,
			blur: 2,
			elevation: 1,
		}),
	},
	optionContent: {
		flex: 1,
	},
	optionTitle: {
		fontSize: 16,
		fontWeight: "700",
		marginBottom: 2,
	},
	optionDescription: {
		fontSize: 13,
	},
	cancelButton: {
		paddingVertical: 14,
		borderRadius: 14,
		alignItems: "center",
	},
	cancelButtonText: {
		fontSize: 15,
		fontWeight: "700",
	},
});

export default ShareModal;
