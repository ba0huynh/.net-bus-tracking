import { StyleSheet, View } from "react-native";
import Text from "@/components/ui/text";

/** The route number on the route's own colour, like a bus-stop sign. */
export default function RouteBadge({
	code,
	color,
	size = "md",
}: {
	code: string;
	color?: string | null;
	size?: "sm" | "md" | "lg";
}) {
	const dims = { sm: 26, md: 36, lg: 48 }[size];
	return (
		<View
			style={[
				styles.badge,
				{
					minWidth: dims,
					height: dims,
					borderRadius: dims / 3.2,
					backgroundColor: color || "#2C7BE5",
				},
			]}
		>
			<Text
				style={[
					styles.code,
					{ fontSize: size === "lg" ? 18 : size === "sm" ? 12 : 14 },
				]}
				numberOfLines={1}
			>
				{code}
			</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	badge: {
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 6,
	},
	code: { color: "#ffffff", fontWeight: "800" },
});
