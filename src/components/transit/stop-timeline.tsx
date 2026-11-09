import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import type { Stop, StopTime } from "@/api/types";
import { formatServiceSeconds } from "@/common/format/time";
import Text from "@/components/ui/text";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * A trip's stops top to bottom, with planned times: passed stops faded, the
 * next one highlighted. Order comes from `sequence`.
 */
export default function StopTimeline({
	stopTimes,
	stops,
	nextStopId,
	color,
	onStopPress = (id) => router.push(`/stop/${id}`),
}: {
	stopTimes: StopTime[];
	stops: Map<number, Stop>;
	nextStopId: number | null;
	color: string;
	onStopPress?: (stopId: number) => void;
}) {
	const { colors } = useTheme();
	const ordered = [...stopTimes].sort((a, b) => a.sequence - b.sequence);
	const nextIndex = ordered.findIndex((s) => s.stopId === nextStopId);

	return (
		<View>
			{ordered.map((st, i) => {
				const passed = nextIndex >= 0 && i < nextIndex;
				const next = i === nextIndex;
				const stop = stops.get(st.stopId);
				return (
					<Pressable
						key={`${st.sequence}-${st.stopId}`}
						onPress={() => onStopPress(st.stopId)}
						style={styles.row}
					>
						<View style={styles.rail}>
							<View
								style={[
									styles.line,
									{
										backgroundColor:
											i === 0
												? "transparent"
												: passed || next
													? color
													: colors.border,
									},
								]}
							/>
							<View
								style={[
									styles.dot,
									{
										borderColor: passed || next ? color : colors.border,
										backgroundColor: next ? color : colors.background,
									},
									next && styles.dotNext,
								]}
							/>
							<View
								style={[
									styles.line,
									{
										backgroundColor:
											i === ordered.length - 1
												? "transparent"
												: passed
													? color
													: colors.border,
									},
								]}
							/>
						</View>
						<View style={[styles.body, passed && { opacity: 0.5 }]}>
							<Text style={[styles.name, next && { color }]} numberOfLines={1}>
								{stop?.name ?? `#${st.stopId}`}
							</Text>
						</View>
						<Text style={[styles.time, passed && { opacity: 0.5 }]}>
							{formatServiceSeconds(st.arrivalSeconds)}
						</Text>
					</Pressable>
				);
			})}
		</View>
	);
}

const styles = StyleSheet.create({
	row: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 12 },
	rail: { width: 20, alignItems: "center", alignSelf: "stretch" },
	line: { flex: 1, width: 3 },
	dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 },
	dotNext: { width: 18, height: 18, borderRadius: 9 },
	body: { flex: 1 },
	name: { fontSize: 15, fontWeight: "700" },
	time: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
