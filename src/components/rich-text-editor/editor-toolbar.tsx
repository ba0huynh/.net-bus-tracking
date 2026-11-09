import {
	Bold,
	Heading,
	Italic,
	List,
	ListOrdered,
	type LucideIcon,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet } from "react-native";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import type { ActiveFormats, EditorCommand } from "./editor-protocol";

const BUTTONS: { name: EditorCommand; Icon: LucideIcon; labelKey: string }[] = [
	{ name: "bold", Icon: Bold, labelKey: "bold" },
	{ name: "italic", Icon: Italic, labelKey: "italic" },
	{ name: "heading", Icon: Heading, labelKey: "heading" },
	{ name: "ul", Icon: List, labelKey: "bulletList" },
	{ name: "ol", Icon: ListOrdered, labelKey: "numberedList" },
];

/** The formatting buttons above the editor; the one the caret is in is lit. */
export default function EditorToolbar({
	active,
	onCommand,
}: {
	active: ActiveFormats;
	onCommand: (name: EditorCommand) => void;
}) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	return (
		<View
			surface="transparent"
			style={[styles.bar, { borderBottomColor: colors.border }]}
		>
			{BUTTONS.map(({ name, Icon, labelKey }) => {
				const on = !!active[name];
				return (
					<Pressable
						key={name}
						onPress={() => onCommand(name)}
						accessibilityRole="button"
						accessibilityLabel={t(`comp:richText.${labelKey}`)}
						accessibilityState={{ selected: on }}
						hitSlop={4}
						style={({ pressed }) => [
							styles.button,
							on && { backgroundColor: colors.primaryMuted },
							pressed && styles.pressed,
						]}
					>
						<Icon size={18} color={on ? colors.primary : colors.textMuted} />
					</Pressable>
				);
			})}
		</View>
	);
}

const styles = StyleSheet.create({
	bar: {
		flexDirection: "row",
		gap: 4,
		paddingHorizontal: 8,
		paddingVertical: 6,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	button: {
		width: 36,
		height: 36,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
	},
	pressed: { opacity: 0.6 },
});
