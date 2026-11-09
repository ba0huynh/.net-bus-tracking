import { useEffect, useState } from "react";
import { Animated, StyleSheet } from "react-native";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * The shape of the loaded list — a day header over its shift cards — so the
 * page does not jump when the real rows arrive.
 *
 * Pulses between two theme colours rather than using the shared `Skeleton`,
 * whose grey is hardcoded and disappears against a dark background.
 */
export default function ShiftListSkeleton({ groups = 3 }: { groups?: number }) {
	// Lazy initial state, not a ref: the value has to survive re-renders and be
	// readable while rendering, and building it inline would restart the loop
	// on every pass while leaking the old one.
	const [pulse] = useState(() => new Animated.Value(0));

	useEffect(() => {
		const loop = Animated.loop(
			Animated.sequence([
				Animated.timing(pulse, {
					toValue: 1,
					duration: 800,
					useNativeDriver: false,
				}),
				Animated.timing(pulse, {
					toValue: 0,
					duration: 800,
					useNativeDriver: false,
				}),
			]),
		);
		loop.start();
		return () => loop.stop();
	}, [pulse]);

	return (
		<View surface="transparent" style={styles.container}>
			{Array.from({ length: groups }).map((_, index) => (
				// The first day of a list usually holds more shifts than the rest.
				<DayGroup key={index} pulse={pulse} shifts={index === 0 ? 2 : 1} />
			))}
		</View>
	);
}

function DayGroup({
	pulse,
	shifts,
}: {
	pulse: Animated.Value;
	shifts: number;
}) {
	const { colors } = useTheme();
	const backgroundColor = pulse.interpolate({
		inputRange: [0, 1],
		outputRange: [colors.surface, colors.border],
	});

	return (
		<View surface="transparent" style={styles.group}>
			<View surface="transparent" style={styles.dateHeader}>
				<Animated.View style={[styles.dateText, { backgroundColor }]} />
				<Animated.View style={[styles.dateBtn, { backgroundColor }]} />
			</View>

			{Array.from({ length: shifts }).map((_, index) => (
				<Animated.View
					key={index}
					style={[
						styles.shiftCard,
						{ backgroundColor, borderColor: colors.border },
					]}
				/>
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { paddingHorizontal: 16, gap: 8 },
	group: { gap: 8, marginBottom: 8 },
	dateHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 4,
	},
	dateText: { width: 160, height: 13, borderRadius: 7 },
	dateBtn: { width: 32, height: 32, borderRadius: 6 },
	shiftCard: {
		height: 46,
		borderRadius: 10,
		borderWidth: 1,
	},
});
