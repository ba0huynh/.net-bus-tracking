import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
	ActivityIndicator,
	Image,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	TextInput,
	TouchableOpacity,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { keepMedia } from "@/common/functions/keep-media";
import DesktopBackBar from "@/components/desktop-back-bar";
import { Text } from "@/components/ui/font-text";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";

/**
 * A pushed screen, not a modal: the route already covers the display, and a
 * Modal would sit above the navigator and hide the stack's own header.
 */
const NewChat = ({
	onCreate,
	onBack,
	defaultName = "",
}: {
	defaultName?: string;
	onBack?: () => void;
	onCreate?: (ar8: {
		name: string;
		image: ImagePicker.ImagePickerAsset | null;
	}) => Promise<void>;
}) => {
	const [groupName, setGroupName] = useState(defaultName);
	const [image, setImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
	const { colors, isDark } = useTheme();
	const [isCreating, setIsCreating] = useState(false);
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const handleCreate = async () => {
		if (!onCreate) return;
		setIsCreating(true);
		try {
			await onCreate({ name: groupName, image });
		} finally {
			setIsCreating(false);
		}
	};
	const pickImage = async () => {
		const result = await ImagePicker.launchImageLibraryAsync({
			// iOS: JPEG rather than HEIC, which the server does not take.
			preferredAssetRepresentationMode:
				ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
			mediaTypes: ["images"],
			allowsEditing: true,
			aspect: [1, 1],
			quality: 0.8,
		});
		if (!result.canceled) {
			const [picked] = keepMedia(result.assets);
			if (picked) setImage(picked);
		}
	};

	const canCreate = groupName.trim().length > 0;

	return (
		<View
			style={[
				styles.screen,
				{
					backgroundColor: colors.background,
					// iOS gets the stack header; Android clears the status bar itself.
					paddingTop: isIOS ? 0 : insets.top,
				},
			]}
		>
			<DesktopBackBar maxWidth={680} onBack={onBack} />
			<ScrollView
				contentContainerStyle={styles.scroll}
				keyboardShouldPersistTaps="handled"
			>
				{/* Avatar picker */}
				<View style={styles.avatarSection}>
					<Pressable onPress={pickImage} style={styles.avatarWrap}>
						{image ? (
							<Image source={{ uri: image.uri }} style={styles.avatar} />
						) : (
							<View
								style={[
									styles.avatarPlaceholder,
									{
										backgroundColor: colors.surface,
										borderColor: colors.primary + "55",
									},
								]}
							>
								<Feather name="camera" size={28} color={colors.primary} />
							</View>
						)}
						<View
							style={[
								styles.avatarBadge,
								{
									backgroundColor: colors.primary,
									borderColor: colors.background,
								},
							]}
						>
							<Feather name="edit-2" size={11} color="#fff" />
						</View>
					</Pressable>
					<Text style={[styles.avatarHint, { color: colors.textMuted }]}>
						Group photo
					</Text>
				</View>

				{/* Name input */}
				<View style={styles.fieldWrap}>
					<Text style={[styles.label, { color: colors.textMuted }]}>
						Group name
					</Text>
					<View
						style={[
							styles.inputRow,
							{
								backgroundColor: isDark ? colors.surface : "#ffffff",
								borderColor: colors.border,
							},
						]}
					>
						<TextInput
							style={[styles.input, { color: colors.text }]}
							placeholder="e.g. Weekend crew"
							placeholderTextColor={colors.textMuted}
							value={groupName}
							onChangeText={setGroupName}
							maxLength={50}
							returnKeyType="done"
							autoFocus
						/>
						{groupName.length > 0 && (
							<Pressable
								onPress={() => setGroupName("")}
								style={styles.clearBtn}
							>
								<Feather name="x" size={16} color={colors.textMuted} />
							</Pressable>
						)}
					</View>
					<Text style={[styles.charCount, { color: colors.textMuted }]}>
						{groupName.length}/50
					</Text>
				</View>
			</ScrollView>

			{/* Create button */}
			<View style={[styles.footer, { backgroundColor: colors.background }]}>
				<View style={styles.footerInner}>
					<TouchableOpacity
						style={[
							styles.createBtn,
							{ backgroundColor: colors.primary },
							(!canCreate || isCreating) && [
								styles.createBtnDisabled,
								{ backgroundColor: colors.surface },
							],
						]}
						onPress={handleCreate} // ← was onCreate?.({ name: groupName, image })
						activeOpacity={0.85}
						disabled={!canCreate || isCreating} // ← add isCreating
					>
						<Text
							style={[
								styles.createBtnText,
								(!canCreate || isCreating) && { color: colors.textMuted },
							]}
						>
							{isCreating ? "Creating…" : "Create Group"}
						</Text>
						{isCreating ? (
							<ActivityIndicator size="small" color={colors.textMuted} />
						) : (
							<Feather
								name="arrow-right"
								size={18}
								color={canCreate ? "#fff" : colors.textMuted}
							/>
						)}
					</TouchableOpacity>
				</View>
			</View>
		</View>
	);
};

export default NewChat;

const styles = StyleSheet.create({
	screen: { flex: 1 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingVertical: 14,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	headerTitle: {
		fontSize: 17,
		fontWeight: "700",
	},
	closeBtn: {
		width: 36,
		height: 36,
		alignItems: "center",
		justifyContent: "center",
	},
	scroll: {
		flexGrow: 1,
		paddingHorizontal: 24,
		paddingTop: 40,
		paddingBottom: 24,
		width: "100%",
		maxWidth: 680,
		alignSelf: "center",
	},

	// Avatar
	avatarSection: {
		alignItems: "center",
		marginBottom: 40,
	},
	avatarWrap: {
		position: "relative",
		marginBottom: 8,
	},
	avatar: {
		width: 96,
		height: 96,
		borderRadius: 48,
	},
	avatarPlaceholder: {
		width: 96,
		height: 96,
		borderRadius: 48,
		borderWidth: 2,
		borderStyle: "dashed",
		alignItems: "center",
		justifyContent: "center",
	},
	avatarBadge: {
		position: "absolute",
		bottom: 2,
		right: 2,
		width: 24,
		height: 24,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 2,
	},
	avatarHint: {
		fontSize: 13,
		fontWeight: "500",
	},

	// Field
	fieldWrap: {
		gap: 6,
	},
	label: {
		fontSize: 13,
		fontWeight: "600",
		letterSpacing: 0.3,
		textTransform: "uppercase",
	},
	inputRow: {
		flexDirection: "row",
		alignItems: "center",
		borderRadius: 12,
		borderWidth: 1.5,
		paddingHorizontal: 14,
		height: 52,
	},
	input: {
		flex: 1,
		fontSize: 16,
		fontWeight: "500",
	},
	clearBtn: {
		padding: 4,
	},
	charCount: {
		fontSize: 12,
		textAlign: "right",
	},

	// Footer
	footer: {
		paddingHorizontal: 24,
		paddingBottom: Platform.OS === "ios" ? 36 : 24,
		paddingTop: 12,
		width: "100%",
	},
	footerInner: {
		width: "100%",
		maxWidth: 680,
		alignSelf: "center",
	},
	createBtn: {
		borderRadius: 14,
		height: 52,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
	},
	createBtnDisabled: {},
	createBtnText: {
		fontSize: 16,
		fontWeight: "700",
		color: "#fff",
		letterSpacing: 0.2,
	},
});
