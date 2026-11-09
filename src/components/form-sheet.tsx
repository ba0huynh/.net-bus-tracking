import { X } from "lucide-react-native";
import type { ReactNode } from "react";
import {
	Pressable,
	ScrollView,
	StyleSheet,
	useWindowDimensions,
	View,
} from "react-native";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * A sheet for a form: title and close button, a scrolling body, and a footer
 * that stays put (save / publish buttons). A centred dialog on wide windows.
 */
export default function FormSheet({
	visible,
	onClose,
	title,
	children,
	footer,
}: {
	visible: boolean;
	onClose: () => void;
	title: string;
	children: ReactNode;
	footer?: ReactNode;
}) {
	const { colors } = useTheme();
	const { height } = useWindowDimensions();
	return (
		<ModalUI visible={visible} onVisibleChange={(v) => !v && onClose()}>
			<View style={[styles.head, { borderBottomColor: colors.border }]}>
				<Text style={styles.title} numberOfLines={1}>
					{title}
				</Text>
				<Pressable onPress={onClose} hitSlop={12}>
					<X size={22} color={colors.textMuted} />
				</Pressable>
			</View>
			<ScrollView
				style={{ maxHeight: height * 0.62 }}
				contentContainerStyle={styles.body}
				keyboardShouldPersistTaps="handled"
			>
				{children}
			</ScrollView>
			{footer ? (
				<View style={[styles.footer, { borderTopColor: colors.border }]}>
					{footer}
				</View>
			) : null}
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	head: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 20,
		paddingVertical: 16,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	title: { flex: 1, fontSize: 18, fontWeight: "800" },
	body: { padding: 20, gap: 14 },
	footer: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 10,
		paddingHorizontal: 20,
		paddingVertical: 12,
		borderTopWidth: StyleSheet.hairlineWidth,
	},
});
