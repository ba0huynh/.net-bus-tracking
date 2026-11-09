import { Stack } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import {
	ActivityIndicator,
	Platform,
	Pressable,
	StyleSheet,
	Switch,
	TextInput,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MascotLoading from "@/components/mascot/mascot-loading";
import EmptyState from "@/components/screens/Empty";
import LoadingScreen from "@/components/screens/Loading";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useKeyboard } from "@/hooks/contexts/keyboard.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useWorkerGroupFormView from "./worker-group-form-view.hook";
/**
 * Creating a worker group, or editing one.
 *
 * A screen rather than the bottom sheet this used to be: the sheet had the
 * keyboard over its own buttons on a short phone, no room to explain what
 * auto-verify actually does, and no address — so nothing could link to it.
 */
export default function WorkerGroupFormView({
	groupId,
}: {
	groupId?: string;
} = {}) {
	const {
		isSignedIn,
		isEditing,
		isMissing,
		isLoading,
		name,
		setName,
		isAutoVerified,
		setIsAutoVerified,
		isValid,
		isSaving,
		hasFailed,
		submit,
		cancel,
	} = useWorkerGroupFormView(groupId);
	const { t } = useTranslate("screens.groups.");
	const { colors, isDark } = useTheme();
	const { width, isDesktop } = useResponsive();
	const insets = useSafeAreaInsets();
	const { isIOS } = usePlatform();
	const { keyboardHeight } = useKeyboard();

	// Shrinks the page to the space the keyboard leaves, so the footer rides up
	// with it. The inset comes off here because the footer still pays it below —
	// the keyboard covers the home indicator, and counting it at both ends would
	// leave a gap between the buttons and the keyboard.
	const avoidKeyboardStyle = useAnimatedStyle(() => ({
		paddingBottom: Math.max(keyboardHeight.value - insets.bottom, 0),
	}));

	if (!isSignedIn) return <LoadingScreen />;

	const headerPadding = isIOS ? 16 : insets.top + 16;

	// Reached by a link to a group that is gone, or one that was never theirs.
	if (isMissing)
		return (
			<View surface="background" style={styles.root}>
				<View
					surface="transparent"
					style={[styles.centered, { paddingTop: headerPadding }]}
				>
					<EmptyState
						icon="alert-circle-outline"
						title={t("form.missingTitle")}
						description={t("form.missingDescription")}
						actionLabel={t("form.back")}
						onAction={cancel}
					/>
				</View>
			</View>
		);

	if (isLoading)
		return (
			<View surface="background" style={styles.root}>
				<View surface="transparent" style={styles.centered}>
					<MascotLoading />
				</View>
			</View>
		);

	return (
		<Animated.View
			style={[
				styles.root,
				{ backgroundColor: colors.background },
				avoidKeyboardStyle,
			]}
		>
			{/* useDefaultScreenOptions only shows the stack header on iOS, so Android
          clears the status bar here. */}
			<View
				surface="transparent"
				style={[
					styles.content,
					{ paddingTop: isDesktop ? 16 : headerPadding },
				]}
			>
				{/* The title in the stack header, on the right opposite the back
            arrow, rather than a block of the page above the form. */}
				<Stack.Screen
					options={{
						headerTitle: "",
						headerRight: () => (
							<View
								surface="transparent"
								style={[styles.headerBlock, { maxWidth: width - 80 }]}
							>
								<Text
									variant="subheading"
									style={styles.title}
									numberOfLines={1}
								>
									{isEditing ? t("form.editTitle") : t("form.createTitle")}
								</Text>
								<Text variant="muted" style={styles.subtitle} numberOfLines={1}>
									{t("form.subtitle")}
								</Text>
							</View>
						),
					}}
				/>

				<View style={[styles.innerWrap, isDesktop && styles.desktopWrap]}>
					{isDesktop && (
						<View surface="transparent" style={styles.desktopHeader}>
							<Pressable
								onPress={cancel}
								accessibilityRole="button"
								accessibilityLabel={t("translation:common.back", {
									defaultValue: "Quay lại",
								})}
								style={styles.backBtn}
							>
								<ChevronLeft size={24} color={colors.primary} />
							</Pressable>
							<View surface="transparent" style={styles.desktopHeaderText}>
								<Text
									variant="subheading"
									style={styles.desktopTitle}
									numberOfLines={1}
								>
									{isEditing ? t("form.editTitle") : t("form.createTitle")}
								</Text>
								<Text
									variant="muted"
									style={styles.desktopSubtitle}
									numberOfLines={1}
								>
									{t("form.subtitle")}
								</Text>
							</View>
						</View>
					)}

					<View surface="transparent" style={styles.field}>
					<Text style={[styles.label, { color: colors.text }]}>
						{t("form.nameLabel")}
					</Text>
					<TextInput
						style={[
							styles.input,
							{
								backgroundColor: isDark ? colors.surface : "#ffffff",
								borderColor: hasFailed ? colors.danger : colors.border,
								color: colors.text,
							},
						]}
						placeholder={t("form.namePlaceholder")}
						placeholderTextColor={colors.textMuted}
						value={name}
						onChangeText={setName}
						autoFocus={!isEditing}
						autoCorrect={false}
						returnKeyType="done"
						onSubmitEditing={submit}
					/>
				</View>

				{/* A row rather than a bare switch: auto-verify decides whether people
            walk straight onto the job, which is not something to toggle without
            saying what it does. */}
				<TouchableOpacity
					onPress={() => setIsAutoVerified(!isAutoVerified)}
					activeOpacity={0.7}
					accessibilityRole="switch"
					accessibilityState={{ checked: isAutoVerified }}
					style={[
						styles.switchRow,
						{
							backgroundColor: colors.surface,
							borderColor: isAutoVerified ? colors.primary : colors.border,
						},
					]}
				>
					<View surface="transparent" style={styles.switchText}>
						<Text style={styles.switchLabel}>{t("form.autoVerifyLabel")}</Text>
						<Text variant="muted" style={styles.switchDescription}>
							{t("form.autoVerifyDescription")}
						</Text>
					</View>
					<Switch
						value={isAutoVerified}
						onValueChange={setIsAutoVerified}
						trackColor={{ false: colors.border, true: colors.primary }}
						thumbColor={isDark ? "#fff" : "#fff"}
					/>
				</TouchableOpacity>

				{hasFailed && (
					<Text style={[styles.error, { color: colors.danger }]}>
						{t("form.saveFailed")}
					</Text>
				)}
				</View>
			</View>

			<View
				surface="surface"
				style={[
					styles.footer,
					{ paddingBottom: insets.bottom + 12, borderTopColor: colors.border },
				]}
			>
				<View style={[styles.footerInner, isDesktop && styles.desktopWrap]}>
				<TouchableOpacity
					onPress={cancel}
					activeOpacity={0.7}
					style={[
						styles.cancelBtn,
						{ borderColor: colors.border, backgroundColor: colors.surface },
					]}
				>
					<Text style={[styles.cancelLabel, { color: colors.textMuted }]}>
						{t("form.cancel")}
					</Text>
				</TouchableOpacity>

				<TouchableOpacity
					onPress={submit}
					activeOpacity={0.85}
					disabled={!isValid || isSaving}
					style={[
						styles.submitBtn,
						{ backgroundColor: colors.primary },
						(!isValid || isSaving) && styles.submitBtnDisabled,
					]}
				>
					{isSaving ? (
						<ActivityIndicator color="#fff" size="small" />
					) : (
						<Text style={styles.submitLabel}>
							{isEditing ? t("form.save") : t("form.create")}
						</Text>
					)}
				</TouchableOpacity>
				</View>
			</View>
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	root: { flex: 1 },
	content: { flex: 1, padding: 24 },
	innerWrap: { width: "100%" },
	desktopWrap: { maxWidth: 680, width: "100%", alignSelf: "center" },
	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		marginBottom: 20,
	},
	desktopHeaderText: { flex: 1, gap: 2 },
	desktopTitle: { fontSize: 18, fontWeight: "700" },
	desktopSubtitle: { fontSize: 13 },
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	footerInner: { flexDirection: "row", gap: 12, width: "100%" },
	centered: { flex: 1, alignItems: "center", justifyContent: "center" },

	headerBlock: {
		alignItems: "flex-end",
		gap: 1,
		// The web header puts it flush against the window edge otherwise.
		paddingRight: Platform.OS === "web" ? 12 : 0,
	},
	title: { fontSize: 16 },
	subtitle: { fontSize: 12 },

	field: { gap: 8 },
	label: { fontSize: 14, fontWeight: "700", marginLeft: 4 },
	input: {
		borderWidth: 1.5,
		borderRadius: 14,
		paddingHorizontal: 16,
		paddingVertical: 14,
		fontSize: 16,
	},

	switchRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		marginTop: 20,
		padding: 16,
		borderRadius: 14,
		borderWidth: 1.5,
	},
	switchText: { flex: 1, gap: 2 },
	switchLabel: { fontSize: 15, fontWeight: "600" },
	switchDescription: { fontSize: 12, lineHeight: 17 },

	error: { fontSize: 13, fontWeight: "600", marginTop: 12, marginLeft: 4 },

	footer: {
		flexDirection: "row",
		gap: 12,
		padding: 16,
		borderTopWidth: 1,
	},
	cancelBtn: {
		flex: 1,
		paddingVertical: 16,
		borderRadius: 16,
		borderWidth: 1.5,
		alignItems: "center",
		justifyContent: "center",
	},
	cancelLabel: { fontSize: 15, fontWeight: "700" },
	submitBtn: {
		flex: 2,
		paddingVertical: 16,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
	},
	submitBtnDisabled: { opacity: 0.5 },
	submitLabel: { fontSize: 16, fontWeight: "800", color: "#fff" },
});
