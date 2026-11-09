import { useEffect, useRef } from "react";
import { Animated, StyleSheet } from "react-native";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

// ─── Skeleton row ────────────────────────────────────────────────────────────
function SkeletonRow({ pulseAnim }: { pulseAnim: Animated.Value }) {
	const { colors } = useTheme();

	const bg = pulseAnim.interpolate({
		inputRange: [0, 1],
		outputRange: [colors.surface, colors.border],
	});

	return (
		<View style={skeletonStyles.row}>
			{/* Avatar circle */}
			<Animated.View style={[skeletonStyles.avatar, { backgroundColor: bg }]} />

			<View style={skeletonStyles.lines}>
				{/* Name line */}
				<Animated.View
					style={[skeletonStyles.nameLine, { backgroundColor: bg }]}
				/>
				{/* Preview line */}
				<Animated.View
					style={[skeletonStyles.previewLine, { backgroundColor: bg }]}
				/>
			</View>

			{/* Timestamp stub */}
			<Animated.View
				style={[skeletonStyles.timestamp, { backgroundColor: bg }]}
			/>
		</View>
	);
}

const skeletonStyles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 16,
		paddingVertical: 12,
		gap: 12,
	},
	avatar: {
		width: 48,
		height: 48,
		borderRadius: 24,
	},
	lines: {
		flex: 1,
		gap: 8,
		backgroundColor: "transparent",
	},
	nameLine: {
		height: 14,
		borderRadius: 7,
		width: "55%",
	},
	previewLine: {
		height: 12,
		borderRadius: 6,
		width: "80%",
	},
	timestamp: {
		width: 36,
		height: 11,
		borderRadius: 6,
		alignSelf: "flex-start",
		marginTop: 4,
	},
});

// ─── Skeleton list ────────────────────────────────────────────────────────────
export default function ChatLoading({ count = 8 }: { count?: number }) {
	// Kept in a ref and driven from an effect: building the value during render
	// restarted the loop on every render and left the old ones running.
	const pulseAnim = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		const loop = Animated.loop(
			Animated.sequence([
				Animated.timing(pulseAnim, {
					toValue: 1,
					duration: 800,
					useNativeDriver: false,
				}),
				Animated.timing(pulseAnim, {
					toValue: 0,
					duration: 800,
					useNativeDriver: false,
				}),
			]),
		);
		loop.start();
		return () => loop.stop();
	}, [pulseAnim]);

	return (
		<>
			{Array.from({ length: count }).map((_, i) => (
				<SkeletonRow key={i} pulseAnim={pulseAnim} />
			))}
		</>
	);
}
