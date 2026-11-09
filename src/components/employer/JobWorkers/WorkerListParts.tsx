import { Search, UsersRound } from "lucide-react-native";
import { StyleSheet, useWindowDimensions } from "react-native";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/**
 * The pieces the joined-worker list and the pending-worker page both use. They
 * are here rather than in either view so the two lists cannot drift apart.
 */

export function WorkerSearchInput({
	value,
	onChangeText,
}: {
	value: string;
	onChangeText: (text: string) => void;
}) {
	const { t } = useTranslate("screens.jobWorkers.");
	const { colors } = useTheme();
	return (
		<Input
			value={value}
			onChangeText={onChangeText}
			placeholder={t("searchPlaceholder")}
			containerStyle={styles.searchInput}
			leftIcon={<Search size={16} color={colors.textMuted} />}
		/>
	);
}

/**
 * The same search, sized to sit in a page's header beside the back arrow —
 * room for the arrow, and no wider than a phone's. A component of its own so
 * the header re-rendering on each keystroke keeps the same input and focus.
 */
export function HeaderWorkerSearch(props: {
	value: string;
	onChangeText: (text: string) => void;
}) {
	const { width } = useWindowDimensions();
	return (
		<View surface="transparent" style={{ width: Math.min(width - 96, 520) }}>
			<WorkerSearchInput {...props} />
		</View>
	);
}

export function WorkerListEmpty({ text }: { text?: string }) {
	const { t } = useTranslate("screens.jobWorkers.");
	const { colors } = useTheme();
	return (
		<View
			surface="surface"
			style={[styles.emptyState, { borderColor: colors.border }]}
		>
			<View
				surface="transparent"
				style={[
					styles.emptyStateIcon,
					{ backgroundColor: colors.primarySubtle },
				]}
			>
				<UsersRound size={22} color={colors.primary} />
			</View>
			<Text variant="muted" style={styles.emptyStateText}>
				{text ?? t("noWorkers")}
			</Text>
		</View>
	);
}

export function WorkerSeparator() {
	return <View surface="transparent" style={styles.separator} />;
}

const styles = StyleSheet.create({
	searchInput: { height: 44 },
	separator: { height: 12 },
	emptyState: {
		borderRadius: 12,
		borderWidth: 1,
		padding: 32,
		alignItems: "center",
		gap: 16,
	},
	emptyStateIcon: {
		width: 48,
		height: 48,
		borderRadius: 24,
		alignItems: "center",
		justifyContent: "center",
	},
	emptyStateText: { textAlign: "center" },
});
