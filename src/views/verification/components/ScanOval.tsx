import { Feather } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { USE_NATIVE_DRIVER } from "@/common/constants/animation";

type ScanPhase = "idle" | "scanning" | "analysing" | "done";

const ScanOval = ({ phase }: { phase: ScanPhase }) => {
	const pulse = useRef(new Animated.Value(1)).current;
	const borderOpacity = useRef(new Animated.Value(1)).current;
	const loopRef = useRef<Animated.CompositeAnimation | null>(null);

	useEffect(() => {
		if (phase === "scanning") {
			loopRef.current = Animated.loop(
				Animated.sequence([
					Animated.timing(pulse, {
						toValue: 1.04,
						duration: 700,
						useNativeDriver: USE_NATIVE_DRIVER,
					}),
					Animated.timing(pulse, {
						toValue: 1,
						duration: 700,
						useNativeDriver: USE_NATIVE_DRIVER,
					}),
				]),
			);
			loopRef.current.start();
		} else {
			loopRef.current?.stop();
			Animated.spring(pulse, {
				toValue: 1,
				useNativeDriver: USE_NATIVE_DRIVER,
			}).start();
		}

		if (phase === "analysing") {
			Animated.loop(
				Animated.sequence([
					Animated.timing(borderOpacity, {
						toValue: 0.3,
						duration: 400,
						useNativeDriver: USE_NATIVE_DRIVER,
					}),
					Animated.timing(borderOpacity, {
						toValue: 1,
						duration: 400,
						useNativeDriver: USE_NATIVE_DRIVER,
					}),
				]),
			).start();
		} else {
			borderOpacity.setValue(1);
		}
	}, [borderOpacity, phase, pulse]);

	const borderColor =
		phase === "done"
			? "#34D399"
			: phase === "scanning"
				? "#6366F1"
				: phase === "analysing"
					? "#FBBF24"
					: "rgba(255,255,255,0.55)";

	return (
		<Animated.View
			style={[
				ovalStyles.oval,
				{ transform: [{ scaleX: pulse }, { scaleY: pulse }], borderColor },
				phase === "scanning" && ovalStyles.solid,
				phase === "analysing" && ovalStyles.solid,
				phase === "done" && ovalStyles.solid,
			]}
		>
			{/* Corner tick marks */}
			<View style={ovalStyles.cornerTL} />
			<View style={ovalStyles.cornerTR} />
			<View style={ovalStyles.cornerBL} />
			<View style={ovalStyles.cornerBR} />

			{/* Done checkmark */}
			{phase === "done" && (
				<View style={ovalStyles.checkCircle}>
					<Feather name="check" size={32} color="#fff" />
				</View>
			)}
		</Animated.View>
	);
};

const ovalStyles = StyleSheet.create({
	oval: {
		width: 220,
		height: 285,
		borderRadius: 110,
		borderWidth: 2.5,
		borderStyle: "dashed",
		alignItems: "center",
		justifyContent: "center",
	},
	solid: { borderStyle: "solid" },
	cornerTL: {
		position: "absolute",
		top: 16,
		left: 24,
		width: 18,
		height: 18,
		borderTopWidth: 2,
		borderLeftWidth: 2,
		borderColor: "rgba(255,255,255,0.35)",
		borderTopLeftRadius: 4,
	},
	cornerTR: {
		position: "absolute",
		top: 16,
		right: 24,
		width: 18,
		height: 18,
		borderTopWidth: 2,
		borderRightWidth: 2,
		borderColor: "rgba(255,255,255,0.35)",
		borderTopRightRadius: 4,
	},
	cornerBL: {
		position: "absolute",
		bottom: 16,
		left: 24,
		width: 18,
		height: 18,
		borderBottomWidth: 2,
		borderLeftWidth: 2,
		borderColor: "rgba(255,255,255,0.35)",
		borderBottomLeftRadius: 4,
	},
	cornerBR: {
		position: "absolute",
		bottom: 16,
		right: 24,
		width: 18,
		height: 18,
		borderBottomWidth: 2,
		borderRightWidth: 2,
		borderColor: "rgba(255,255,255,0.35)",
		borderBottomRightRadius: 4,
	},
	checkCircle: {
		width: 64,
		height: 64,
		borderRadius: 32,
		backgroundColor: "#34D399",
		alignItems: "center",
		justifyContent: "center",
	},
});

export default ScanOval;
export type { ScanPhase };
