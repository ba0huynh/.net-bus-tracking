import { useMemo, useRef } from "react";
import type { ScrollViewInstance } from "react-native";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./text";
import View from "./view";

/** Quarter-hour steps: fine enough for a shift, short enough to scan. */
const STEP_MINUTES = 15;
const ROW_HEIGHT = 44;

/**
 * A list of times, for the web build.
 *
 * The native pickers behind `DateTimePicker` have no web implementation — the
 * field simply did nothing there — and a wheel is not a browser idiom anyway.
 * Shifts are set to the quarter hour, so a list is both shorter to scan and
 * easier to hit with a mouse than a pair of number inputs.
 */
export default function WebTimePicker({
	value,
	onChange,
}: {
	value: Date | null;
	onChange: (date: Date) => void;
}) {
	const { colors } = useTheme();
	const scrollRef = useRef<ScrollViewInstance>(null);

	const options = useMemo(() => {
		const times: { hour: number; minute: number; label: string }[] = [];
		for (let minutes = 0; minutes < 24 * 60; minutes += STEP_MINUTES) {
			const hour = Math.floor(minutes / 60);
			const minute = minutes % 60;
			times.push({
				hour,
				minute,
				label: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
			});
		}
		return times;
	}, []);

	// Nearest step to what is already chosen, so the list opens where the eye is.
	const selectedIndex = value
		? Math.round((value.getHours() * 60 + value.getMinutes()) / STEP_MINUTES) %
			options.length
		: -1;

	return (
		<ScrollView
			ref={scrollRef}
			style={styles.list}
			contentOffset={{
				x: 0,
				// Three rows above it, so it is not pinned to the very top edge.
				y: Math.max(0, (selectedIndex - 3) * ROW_HEIGHT),
			}}
		>
			{options.map((option, index) => {
				const isSelected = index === selectedIndex;
				return (
					<TouchableOpacity
						key={option.label}
						activeOpacity={0.7}
						accessibilityRole="button"
						onPress={() => {
							// Keeps the day it already had — this only sets the clock.
							const next = new Date(value ?? new Date());
							next.setHours(option.hour, option.minute, 0, 0);
							onChange(next);
						}}
						style={[
							styles.row,
							isSelected && { backgroundColor: colors.primary + "18" },
						]}
					>
						<Text
							style={[
								styles.label,
								{ color: isSelected ? colors.primary : colors.text },
								isSelected && styles.labelSelected,
							]}
						>
							{option.label}
						</Text>
					</TouchableOpacity>
				);
			})}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	list: { maxHeight: ROW_HEIGHT * 6 },
	row: {
		height: ROW_HEIGHT,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 8,
	},
	label: { fontSize: 15, fontWeight: "500" },
	labelSelected: { fontWeight: "700" },
});
