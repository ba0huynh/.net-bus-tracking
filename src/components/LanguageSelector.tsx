import { Image } from "expo-image";
import { useState, useTransition } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/font-text";
import { useTheme } from "@/hooks/contexts/theme.context";
import { type Language, SupportedLanguages, saveLanguage } from "@/i18n";
import BottomSheet from "./bottom-sheet";

export interface LanguageSelectorProps {
	isOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	interactive?: boolean;
}

const LanguageSelector = ({
	isOpen,
	onOpenChange,
	interactive = true,
}: LanguageSelectorProps = {}) => {
	const { i18n, t } = useTranslation();
	const { colors, isDark } = useTheme();
	const styles = createStyles(colors, isDark);
	const [isShownModal, setIsShownModal] = useState(false);
	const [selectedLanguage, setSelectedLanguage] = useState<Language | null>(
		null,
	);
	const [isPending, startTransition] = useTransition();

	const isModalOpen = isOpen !== undefined ? isOpen : isShownModal;
	const setModalOpen = (open: boolean) => {
		if (isOpen === undefined) {
			setIsShownModal(open);
		}
		onOpenChange?.(open);
	};

	const handleLanguageSelect = (item: Language) => {
		setSelectedLanguage(item);

		startTransition(async () => {
			await saveLanguage(item);
			setSelectedLanguage(null);
			setModalOpen(false);
		});
	};

	return (
		<View>
			<View pointerEvents={interactive ? "auto" : "none"}>
				<Pressable
					onPress={() => setModalOpen(true)}
					style={({ pressed, hovered }) => [
						styles.triggerButton,
						hovered && styles.triggerButtonHovered,
						interactive && pressed && styles.triggerButtonPressed,
					]}
				>
					<Image
						source={t("data.image")}
						style={styles.flagImage}
						contentFit="contain"
					/>
					<Text style={styles.triggerText}>{t("data.name")}</Text>
					<Text style={styles.chevron}>▼</Text>
				</Pressable>
			</View>

			<BottomSheet
				visible={isModalOpen}
				// Not dismissable mid-switch: closing would hide the spinner while the
				// language is still being applied.
				onDismiss={() => {
					if (!isPending) setModalOpen(false);
				}}
			>
				<View style={styles.sheetContent}>
					<Text style={styles.sheetTitle}>
						{t("screens.userProfile.language")}
					</Text>
					{/* A plain list, not FlashList: a handful of rows, and FlashList
              cannot size itself inside a sheet that wraps its content. */}
					{SupportedLanguages.map((item, index) => {
						const isSelected = i18n.language === item;
						const isLoadingThis = isPending && selectedLanguage === item;
						const languageData = (i18n.getDataByLanguage(item) as any)[
							"translation"
						]["data"];

						return (
							<View key={item}>
								{index > 0 && <View style={styles.separator} />}
								<Pressable
									onPress={() => {
										if (!isPending) handleLanguageSelect(item as Language);
									}}
									style={({ pressed }) => [
										styles.languageItem,
										isSelected && styles.selectedLanguage,
										pressed && !isPending && styles.pressedLanguage,
										isPending && !isLoadingThis && styles.dimmedLanguage,
									]}
								>
									<View style={styles.languageContent}>
										<View style={styles.flagContainer}>
											<Image
												source={languageData?.image}
												style={styles.languageFlag}
												contentFit="cover"
											/>
										</View>
										<Text
											style={[
												styles.languageName,
												isSelected && styles.selectedLanguageName,
											]}
										>
											{languageData?.name}
										</Text>
									</View>

									{isLoadingThis ? (
										<ActivityIndicator size="small" color="#0066cc" />
									) : isSelected ? (
										<View style={styles.checkmark}>
											<Text style={styles.checkmarkText}>✓</Text>
										</View>
									) : null}
								</Pressable>
							</View>
						);
					})}
				</View>
			</BottomSheet>
		</View>
	);
};

export default LanguageSelector;

const createStyles = (
	colors: {
		background: string;
		surface: string;
		primary: string;
		text: string;
		textMuted: string;
		border: string;
	},
	isDark: boolean,
) =>
	StyleSheet.create({
		triggerButton: {
			flexDirection: "row",
			alignItems: "center",
			paddingHorizontal: 12,
			paddingVertical: 8,
			height: 40,
			backgroundColor: isDark ? "transparent" : "#ffffff",
			borderRadius: 8,
			gap: 8,
		},
		triggerButtonPressed: {
			opacity: 0.7,
		},
		triggerButtonHovered: {
			backgroundColor: colors.surface,
		},
		flagImage: {
			width: 24,
			height: 18,
			borderRadius: 2,
		},
		triggerText: {
			fontSize: 14,
			fontWeight: "500",
			color: colors.text,
		},
		chevron: {
			fontSize: 10,
			color: colors.textMuted,
			marginLeft: "auto",
		},
		sheetContent: {
			paddingTop: 4,
			paddingBottom: 12,
		},
		sheetTitle: {
			fontSize: 17,
			fontWeight: "700",
			color: colors.text,
			paddingHorizontal: 20,
			paddingBottom: 8,
		},
		languageItem: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "space-between",
			paddingHorizontal: 20,
			paddingVertical: 16,
		},
		// The sheet sits on `background`, so the selected row lifts onto `surface`
		// — the reverse of the old modal, which was itself a surface.
		selectedLanguage: {
			backgroundColor: colors.surface,
		},
		pressedLanguage: {
			opacity: 0.7,
		},
		dimmedLanguage: {
			opacity: 0.4,
		},
		languageContent: {
			flexDirection: "row",
			alignItems: "center",
			gap: 16,
			flex: 1,
		},
		flagContainer: {
			width: 48,
			height: 36,
			borderRadius: 6,
			overflow: "hidden",
			backgroundColor: colors.background,
			justifyContent: "center",
			alignItems: "center",
			borderWidth: 1,
			borderColor: colors.border,
		},
		languageFlag: {
			width: "100%",
			height: "100%",
		},
		languageName: {
			fontSize: 16,
			fontWeight: "500",
			color: colors.text,
		},
		selectedLanguageName: {
			color: colors.primary,
			fontWeight: "600",
		},
		checkmark: {
			width: 24,
			height: 24,
			borderRadius: 12,
			backgroundColor: colors.primary,
			justifyContent: "center",
			alignItems: "center",
		},
		checkmarkText: {
			color: "#ffffff",
			fontSize: 14,
			fontWeight: "700",
		},
		separator: {
			height: 1,
			backgroundColor: colors.border,
			marginHorizontal: 20,
		},
	});
