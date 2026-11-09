import { StickyNote } from "lucide-react-native";
import {
	type StyleProp,
	StyleSheet,
	type TextStyle,
	type ViewStyle,
} from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * The employer's notes on a shift — `shift.notes` — wherever a shift is shown.
 * Clamp it with `numberOfLines` in a list; leave it whole on a detail screen,
 * with a `label` over it. Nothing at all when there are no notes.
 */
export default function ShiftNotes({
	notes,
	label,
	numberOfLines,
	style,
	textStyle,
}: {
	notes: string | null | undefined;
	label?: string;
	numberOfLines?: number;
	style?: StyleProp<ViewStyle>;
	textStyle?: StyleProp<TextStyle>;
}) {
	const { colors } = useTheme();
	const text = notes?.trim();
	if (!text) return null;
	return (
		<View surface="transparent" style={[styles.container, style]}>
			{!!label && (
				<Text style={[styles.label, { color: colors.text }]}>{label}</Text>
			)}
			<View surface="transparent" style={styles.row}>
				<StickyNote size={14} color={colors.textMuted} style={styles.icon} />
				<Text
					variant="muted"
					style={[styles.text, textStyle]}
					numberOfLines={numberOfLines}
				>
					{text}
				</Text>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { gap: 4 },
	label: { fontSize: 13, fontWeight: "700" },
	row: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
	// Level with the first line of the text, not the middle of a long note.
	icon: { marginTop: 2 },
	text: { flex: 1, fontSize: 13, lineHeight: 19 },
});
