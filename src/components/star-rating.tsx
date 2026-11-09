import { Star } from "lucide-react-native";
import { StyleSheet, TouchableOpacity } from "react-native";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * Five stars, filled up to `rating`. Pass `interactive` to let the viewer pick
 * one — ratings run 1–5, which is what the reviews endpoint accepts.
 */
export default function StarRating({
	rating,
	size = 14,
	interactive = false,
	onSelect,
}: {
	rating: number;
	size?: number;
	interactive?: boolean;
	onSelect?: (rating: number) => void;
}) {
	const { colors } = useTheme();
	return (
		<View surface="transparent" style={styles.row}>
			{[1, 2, 3, 4, 5].map((star) => (
				<TouchableOpacity
					key={star}
					disabled={!interactive}
					onPress={() => onSelect?.(star)}
					activeOpacity={0.7}
				>
					<Star
						size={size}
						color={colors.warning}
						fill={star <= rating ? colors.warning : "transparent"}
					/>
				</TouchableOpacity>
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	row: { flexDirection: "row", gap: 2 },
});
