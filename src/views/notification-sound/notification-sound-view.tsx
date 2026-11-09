import { router } from "expo-router";
import {
	BellRing,
	Check,
	ChevronLeft,
	Music4,
	Play,
} from "lucide-react-native";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { notificationSoundNameKey } from "@/features/notification-sound/notification-sound.catalog";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import useNotificationSoundView from "./notification-sound-view.hook";

export default function NotificationSoundView() {
	const { t } = useTranslate("view:notificationSound.");
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { sounds, selectedId, handleSelect } = useNotificationSoundView();

	return (
		<View style={styles.container}>
			<View
				surface="transparent"
				style={[styles.header, { paddingTop: insets.top + 8 }]}
			>
				<Button
					onPress={() =>
						router.canGoBack() ? router.back() : router.replace("/")
					}
					variant="ghost"
					size="icon"
					style={styles.headerButton}
					icon={<ChevronLeft size={24} color={colors.primary} />}
				/>
				<Text variant="subheading" style={styles.headerTitle} numberOfLines={1}>
					{t("title")}
				</Text>
				<View surface="transparent" style={styles.headerButton} />
			</View>

			<ScrollView
				contentContainerStyle={[
					styles.content,
					{ paddingBottom: insets.bottom + 16 },
				]}
			>
				{/* Why the screen exists: a distinct sound is what tells a
                    JobFling alert apart from every other app's. */}
				<View
					surface="transparent"
					style={[styles.intro, { backgroundColor: colors.primarySubtle }]}
				>
					<BellRing size={18} color={colors.primary} />
					<Text variant="muted" style={styles.introText}>
						{t("description")}
					</Text>
				</View>

				<Section title={t("section")} Icon={Music4}>
					<Text variant="muted" style={styles.hint}>
						{t("hint")}
					</Text>

					{sounds.map((sound) => {
						const isSelected = sound.id === selectedId;
						return (
							<TouchableOpacity
								key={sound.id}
								onPress={() => handleSelect(sound)}
								activeOpacity={0.7}
								accessibilityRole="button"
								accessibilityState={{ selected: isSelected }}
								style={[
									styles.row,
									{
										backgroundColor: colors.surface,
										borderColor: isSelected ? colors.primary : colors.border,
									},
								]}
							>
								<View
									surface="transparent"
									style={[
										styles.iconBadge,
										{ backgroundColor: colors.primarySubtle },
									]}
								>
									<Play size={16} color={colors.primary} />
								</View>

								<Text variant="label" style={styles.name} numberOfLines={1}>
									{t(notificationSoundNameKey(sound), {
										defaultValue: sound.name,
									})}
								</Text>

								{isSelected && <Check size={18} color={colors.primary} />}
							</TouchableOpacity>
						);
					})}
				</Section>
			</ScrollView>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 8,
		paddingBottom: 12,
	},
	headerButton: {
		width: 40,
		height: 40,
	},
	headerTitle: {
		flex: 1,
		fontSize: 17,
		textAlign: "center",
	},
	content: {
		padding: 16,
		gap: 24,
	},
	intro: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 10,
		borderRadius: 12,
		padding: 14,
	},
	introText: {
		flex: 1,
		fontSize: 13,
		lineHeight: 19,
	},
	hint: {
		fontSize: 13,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderRadius: 12,
		borderWidth: 1,
		padding: 12,
	},
	iconBadge: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
	},
	name: {
		flex: 1,
		fontSize: 15,
	},
});
