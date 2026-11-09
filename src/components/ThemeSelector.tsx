import { Moon, Sun } from "lucide-react-native";
import type React from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/font-text";
import { type ThemeMode, useTheme } from "@/hooks/contexts/theme.context";
import BottomSheet from "./bottom-sheet";

interface ThemeOption {
	value: ThemeMode;
	label: string;
	Icon: React.ElementType;
}

export interface ThemeSelectorProps {
	isOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	interactive?: boolean;
}

const ThemeSelector = ({
	isOpen,
	onOpenChange,
	interactive = true,
}: ThemeSelectorProps = {}) => {
	const { t } = useTranslation();
	const { mode, setMode, colors, isDark } = useTheme();
	const styles = createStyles(colors, isDark);
	const [isShownModal, setIsShownModal] = useState(false);

	const isModalOpen = isOpen !== undefined ? isOpen : isShownModal;
	const setModalOpen = (open: boolean) => {
		if (isOpen === undefined) {
			setIsShownModal(open);
		}
		onOpenChange?.(open);
	};

	const themes: ThemeOption[] = [
		{ value: "light", label: t("theme.light"), Icon: Sun },
		{ value: "dark", label: t("theme.dark"), Icon: Moon },
	];

	const currentTheme = themes.find((t) => t.value === mode);

	const handleThemeSelect = (themeValue: ThemeMode) => {
		setMode(themeValue);
		setModalOpen(false);
	};

	return (
		<View>
			<View pointerEvents={interactive ? "auto" : "none"}>
				<Pressable
					onPress={() => setModalOpen(true)}
					style={({ pressed }) => [
						styles.triggerButton,
						interactive && pressed && styles.triggerButtonPressed,
					]}
				>
					{currentTheme && (
						<currentTheme.Icon size={18} color={colors.textMuted} />
					)}
					<Text style={styles.triggerText}>{currentTheme?.label}</Text>
					<Text style={styles.chevron}>▼</Text>
				</Pressable>
			</View>

			<BottomSheet
				visible={isModalOpen}
				onDismiss={() => setModalOpen(false)}
			>
				<View style={styles.sheetContent}>
					<Text style={styles.sheetTitle}>
						{t("screens.userProfile.theme")}
					</Text>
					{themes.map((theme) => {
						const isSelected = mode === theme.value;

						return (
							<Pressable
								key={theme.value}
								onPress={() => handleThemeSelect(theme.value)}
								style={({ pressed }) => [
									styles.themeItem,
									isSelected && styles.selectedTheme,
									pressed && styles.pressedTheme,
								]}
							>
								<View style={styles.themeContent}>
									<View style={styles.iconContainer}>
										<theme.Icon
											size={20}
											color={isSelected ? colors.primary : colors.textMuted}
										/>
									</View>
									<Text
										style={[
											styles.themeName,
											isSelected && styles.selectedThemeName,
										]}
									>
										{theme.label}
									</Text>
								</View>

								{isSelected && (
									<View style={styles.checkmark}>
										<Text style={styles.checkmarkText}>✓</Text>
									</View>
								)}
							</Pressable>
						);
					})}
				</View>
			</BottomSheet>
		</View>
	);
};

export default ThemeSelector;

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
		triggerText: {
			fontSize: 14,
			fontWeight: "500",
			color: colors.text,
			flex: 1,
		},
		chevron: {
			fontSize: 10,
			color: colors.textMuted,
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
		themeItem: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "space-between",
			paddingHorizontal: 20,
			paddingVertical: 16,
		},
		// The sheet sits on `background`, so the selected row lifts onto `surface`.
		selectedTheme: {
			backgroundColor: colors.surface,
		},
		pressedTheme: {
			opacity: 0.7,
		},
		themeContent: {
			flexDirection: "row",
			alignItems: "center",
			gap: 16,
			flex: 1,
		},
		iconContainer: {
			width: 32,
			height: 32,
			borderRadius: 8,
			backgroundColor: colors.background,
			justifyContent: "center",
			alignItems: "center",
		},
		themeName: {
			fontSize: 16,
			fontWeight: "500",
			color: colors.text,
		},
		selectedThemeName: {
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
	});
