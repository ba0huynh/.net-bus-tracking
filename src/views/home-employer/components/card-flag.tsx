import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";

/**
 * A 36px icon on a card that says what it means when it is pressed, so the card
 * itself can stay free of words. Read aloud as its hint.
 */
export default function CardFlag({
	icon,
	color,
	hint,
}: {
	icon: ReactNode;
	color: string;
	hint: string;
}) {
	return (
		<Popover>
			<PopoverTrigger accessibilityLabel={hint}>
				<View
					surface="transparent"
					style={[styles.chip, { backgroundColor: color + "15" }]}
				>
					{icon}
				</View>
			</PopoverTrigger>
			<PopoverContent side="bottom" align="end" style={styles.tip}>
				<Text variant="default" style={styles.tipText}>
					{hint}
				</Text>
			</PopoverContent>
		</Popover>
	);
}

const styles = StyleSheet.create({
	chip: {
		height: 36,
		width: 36,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
	},
	// The popover sizes itself from this width before it has been measured.
	tip: { width: 220, padding: 12 },
	tipText: { fontSize: 13, lineHeight: 18 },
});
