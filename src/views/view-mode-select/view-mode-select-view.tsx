import {
	BriefcaseBusiness,
	ChevronRight,
	type LucideIcon,
	Search,
} from "lucide-react-native";
import { ActivityIndicator, Modal, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { type ViewMode, ViewModes } from "@/features/view-mode/view-mode.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import OnboardingSlides from "./components/onboarding-slides";
import useViewModeSelectView from "./view-mode-select-view.hook";

/**
 * The first thing a new install shows is the choice of finding work or
 * hiring. Once a side is in use, its onboarding follows the first time —
 * worker slides for the worker side, employer slides for the employer side,
 * each remembered on its own, so switching sides later shows the other side's
 * slides once too. When each shows is decided in the hook.
 */
export default function ViewModeSelectView() {
	const { t } = useTranslate("view:viewModeSelect.");
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isNeeded, pending, handleSelect, onboardingMode, finishOnboarding } =
		useViewModeSelectView();

	// A plain function, not a nested component: declaring a component inside
	// render gives it a new identity every pass, which remounts it.
	const renderOption = (mode: ViewMode, Icon: LucideIcon) => (
		<Pressable
			key={mode}
			onPress={() => handleSelect(mode)}
			disabled={!!pending}
			style={({ pressed }) => [
				styles.option,
				{
					borderColor: pending === mode ? colors.primary : colors.border,
					backgroundColor: colors.background,
				},
				pressed && styles.optionPressed,
				!!pending && pending !== mode && styles.optionDimmed,
			]}
		>
			<View
				surface="transparent"
				style={[styles.optionIcon, { backgroundColor: colors.primary + "18" }]}
			>
				<Icon size={22} color={colors.primary} />
			</View>

			<View surface="transparent" style={styles.optionText}>
				<Text variant="subheading" style={styles.optionTitle}>
					{t(`${mode}.title`)}
				</Text>
				<Text style={[styles.optionHint, { color: colors.textMuted }]}>
					{t(`${mode}.description`)}
				</Text>
			</View>

			{pending === mode ? (
				<ActivityIndicator size="small" color={colors.primary} />
			) : (
				<ChevronRight size={18} color={colors.textMuted} />
			)}
		</Pressable>
	);

	// A Modal rather than an absolutely positioned sibling: this renders next to
	// the navigator, and only a Modal reliably covers the native stack header and
	// the tab bar underneath it.
	if (onboardingMode) {
		return (
			<Modal visible animationType="fade" statusBarTranslucent>
				<View
					surface="background"
					style={[
						styles.intro,
						{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 },
					]}
				>
					{/* Keyed by mode, so a switch starts the other side's slides from
              the first one. */}
					<OnboardingSlides
						key={onboardingMode}
						mode={onboardingMode}
						onDone={finishOnboarding}
					/>
				</View>
			</Modal>
		);
	}

	// Mounted unconditionally by the root layout, so it answers for its own
	// visibility rather than making the layout duplicate the condition.
	if (!isNeeded) return null;

	return (
		<Modal visible animationType="fade" statusBarTranslucent>
			<View
				surface="background"
				style={[
					styles.root,
					{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
				]}
			>
				<View surface="transparent" style={styles.heading}>
					<Text variant="heading" style={styles.title}>
						{t("title")}
					</Text>
					<Text style={[styles.subtitle, { color: colors.textMuted }]}>
						{t("description")}
					</Text>
				</View>

				<View surface="transparent" style={styles.options}>
					{renderOption(ViewModes.Worker, Search)}
					{renderOption(ViewModes.Employer, BriefcaseBusiness)}
				</View>

				<Text style={[styles.footnote, { color: colors.textMuted }]}>
					{t("hint")}
				</Text>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	intro: { flex: 1 },
	root: {
		flex: 1,
		paddingHorizontal: 24,
		justifyContent: "center",
		gap: 32,
	},
	heading: { gap: 8 },
	title: { fontSize: 24 },
	subtitle: { fontSize: 14, lineHeight: 20 },

	options: { gap: 12 },
	option: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		borderWidth: 1,
		borderRadius: 14,
		padding: 16,
	},
	optionPressed: { opacity: 0.85 },
	optionDimmed: { opacity: 0.5 },
	optionIcon: {
		width: 44,
		height: 44,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
	},
	optionText: { flex: 1, gap: 2 },
	optionTitle: { fontSize: 16 },
	optionHint: { fontSize: 13, lineHeight: 18 },

	footnote: { fontSize: 12, textAlign: "center", lineHeight: 16 },
});
