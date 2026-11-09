import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./ui/text";
import View from "./ui/view";

export default function Section({
	children,
	title,
	Icon,
	required = false,
}: {
	children: ReactNode;
	title: string;
	Icon: LucideIcon;
	/** Marks the section with an asterisk so users know it must be filled in. */
	required?: boolean;
}) {
	const { colors } = useTheme();
	return (
		<View surface="transparent" style={styles.section}>
			<View surface="transparent" style={styles.sectionHeader}>
				<Icon size={18} color={colors.text} />
				<Text variant="subheading" style={styles.sectionTitle}>
					{title}
					{required && (
						<Text style={[styles.required, { color: colors.danger }]}>
							{" *"}
						</Text>
					)}
				</Text>
			</View>
			{children}
		</View>
	);
}

const styles = StyleSheet.create({
	section: {
		gap: 12,
	},
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	sectionTitle: {
		fontSize: 17,
	},
	required: {
		fontWeight: "700",
	},
});
