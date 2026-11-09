import { ChevronDown, type LucideIcon } from "lucide-react-native";
import React from "react";
import { Animated, StyleSheet, TouchableOpacity } from "react-native";
import { USE_NATIVE_DRIVER } from "@/common/constants/animation";
import { shadow } from "@/common/styles/shadow";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

interface FilterButtonProps {
	isOpen?: boolean;
	isFilterActive: boolean;
	onToggle: () => void;
	label: string;
	icon: LucideIcon;
}

export const FilterButton: React.FC<FilterButtonProps> = ({
	isOpen,
	isFilterActive,
	onToggle,
	label,
	icon: Icon,
}) => {
	const { colors } = useTheme();
	const rotateAnim = React.useRef(new Animated.Value(0)).current;

	React.useEffect(() => {
		Animated.timing(rotateAnim, {
			toValue: isOpen ? 1 : 0,
			duration: 200,
			useNativeDriver: USE_NATIVE_DRIVER,
		}).start();
	}, [isOpen, rotateAnim]);

	const rotate = rotateAnim.interpolate({
		inputRange: [0, 1],
		outputRange: ["0deg", "180deg"],
	});

	const iconColor = isFilterActive ? colors.primary : colors.textMuted;

	return (
		<TouchableOpacity
			style={[
				styles.button,
				{
					borderColor: isFilterActive ? colors.primary : colors.border,
					backgroundColor: isFilterActive
						? colors.primaryMuted
						: colors.background,
				},
			]}
			onPress={onToggle}
			activeOpacity={0.7}
		>
			<View surface="transparent" style={styles.leftContent}>
				<Icon size={17} color={iconColor} />
				<Text
					style={[
						styles.label,
						{ color: isFilterActive ? colors.primary : colors.text },
					]}
				>
					{label}
				</Text>
			</View>

			<View surface="transparent" style={styles.rightContent}>
				{isFilterActive && (
					<View
						surface="transparent"
						style={[
							styles.activeIndicator,
							{ backgroundColor: colors.primary },
						]}
					/>
				)}
				{typeof isOpen === "boolean" && (
					<Animated.View style={{ transform: [{ rotate }] }}>
						<ChevronDown size={14} color={iconColor} />
					</Animated.View>
				)}
			</View>
		</TouchableOpacity>
	);
};

const styles = StyleSheet.create({
	button: {
		flexDirection: "row",
		gap: 6,
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 9,
		borderRadius: 10,
		borderWidth: 1,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.05,
			blur: 2,
			elevation: 2,
		}),
	},
	leftContent: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		flexShrink: 1,
	},
	label: {
		fontSize: 14,
		fontWeight: "500",
	},
	rightContent: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	activeIndicator: {
		width: 7,
		height: 7,
		borderRadius: 3.5,
	},
});
