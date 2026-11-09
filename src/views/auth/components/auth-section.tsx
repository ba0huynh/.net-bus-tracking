import { ChevronLeft } from "lucide-react-native";
import { type ReactNode, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { ScrollViewInstance } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import {
	KeyboardAvoidingView,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DismissKeyboard from "@/components/dismiss-keyboard";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";

export default function AuthSection({
	children,
	onBack,
	showBackButton = true,
}: {
	children: ReactNode;
	onBack?: () => void;
	showBackButton?: boolean;
}) {
	const { isIOS } = usePlatform();
	const scrollViewRef = useRef<ScrollViewInstance>(null);
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { isWideWeb } = useResponsive();

	return (
		<View style={[styles.container, { backgroundColor: colors.background }]}>
			<KeyboardAvoidingView
				behavior={isIOS ? "padding" : "height"}
				style={styles.keyboardView}
				keyboardVerticalOffset={0}
			>
				<DismissKeyboard>
					<ScrollView
						ref={scrollViewRef}
						contentContainerStyle={[
							styles.scrollContent,
							{
								// iOS gets a native header from useDefaultScreenOptions; Android does not.
								paddingTop: isWideWeb ? 32 : 24 + (isIOS ? 0 : insets.top),
								paddingBottom: 40 + insets.bottom,
							},
						]}
						showsVerticalScrollIndicator={false}
						keyboardShouldPersistTaps="handled"
						bounces={false}
					>
						<View
							style={[styles.contentWrap, isWideWeb && styles.desktopContentWrap]}
						>
							{isWideWeb && showBackButton && (
								<TouchableOpacity
									onPress={onBack ?? goBackOrHome}
									style={styles.desktopBackBtn}
									accessibilityRole="button"
									accessibilityLabel={t("common.back", {
										defaultValue: "Quay lại",
									})}
									hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
								>
									<ChevronLeft size={20} color={colors.primary} />
									<Text
										style={[
											styles.desktopBackText,
											{ color: colors.primary },
										]}
									>
										{t("common.back", { defaultValue: "Quay lại" })}
									</Text>
								</TouchableOpacity>
							)}

							<View surface="transparent" style={styles.content}>
								{children}
							</View>
						</View>
					</ScrollView>
				</DismissKeyboard>
			</KeyboardAvoidingView>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	keyboardView: {
		flex: 1,
	},
	scrollContent: {
		flexGrow: 1,
		padding: 24,
		paddingBottom: 40,
	},
	contentWrap: {
		width: "100%",
		maxWidth: 680,
		alignSelf: "center",
	},
	desktopContentWrap: {
		paddingVertical: 16,
	},
	content: {
		width: "100%",
	},
	desktopBackBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		alignSelf: "flex-start",
		marginBottom: 16,
		paddingVertical: 6,
		paddingHorizontal: 8,
		borderRadius: 8,
	},
	desktopBackText: {
		fontSize: 14,
		fontWeight: "600",
	},
});
