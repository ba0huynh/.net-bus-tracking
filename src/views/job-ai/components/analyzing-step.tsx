import { Check } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Animated,
	Easing,
	StyleSheet,
	useWindowDimensions,
} from "react-native";
import { USE_NATIVE_DRIVER } from "@/common/constants/animation";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import AiMascot from "./ai-mascot";

const STEPS = ["stepRead", "stepPlaces", "stepShifts", "stepDraft"] as const;

/**
 * Step 2, while the draft is being made: the mascot bobbing over its pile, and
 * the work it is doing ticked off one by one. The ticks are paced, not tied to
 * the server — they say what is happening, not how far along it is — so the
 * last one stays spinning until the draft arrives.
 */
export default function AnalyzingStep({ t }: { t: (key: string) => string }) {
	const { colors } = useTheme();
	const { width } = useWindowDimensions();
	const [done, setDone] = useState(0);
	const bob = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		const timer = setInterval(
			() => setDone((n) => Math.min(n + 1, STEPS.length - 1)),
			700,
		);
		const loop = Animated.loop(
			Animated.sequence([
				Animated.timing(bob, {
					toValue: 1,
					duration: 700,
					easing: Easing.inOut(Easing.quad),
					useNativeDriver: USE_NATIVE_DRIVER,
				}),
				Animated.timing(bob, {
					toValue: 0,
					duration: 700,
					easing: Easing.inOut(Easing.quad),
					useNativeDriver: USE_NATIVE_DRIVER,
				}),
			]),
		);
		loop.start();
		return () => {
			clearInterval(timer);
			loop.stop();
		};
	}, [bob]);

	const translateY = bob.interpolate({
		inputRange: [0, 1],
		outputRange: [0, -8],
	});

	return (
		<View surface="transparent" style={styles.wrap}>
			<Animated.View style={{ transform: [{ translateY }] }}>
				<AiMascot width={Math.min(width - 48, 440)} />
			</Animated.View>
			<Text style={[styles.title, { color: colors.text }]}>
				{t("analyzingTitle")}
			</Text>
			<View
				surface="surface"
				style={[styles.card, { borderColor: colors.border }]}
			>
				{STEPS.map((key, index) => {
					const isDone = index < done;
					const isCurrent = index === done;
					return (
						<View key={key} surface="transparent" style={styles.row}>
							<View
								surface="transparent"
								style={[
									styles.mark,
									{
										backgroundColor: isDone ? colors.success : "transparent",
										borderColor: isDone ? colors.success : colors.border,
									},
								]}
							>
								{isDone ? (
									<Check size={14} color="#fff" />
								) : isCurrent ? (
									<ActivityIndicator size="small" color={colors.primary} />
								) : null}
							</View>
							<Text
								style={[
									styles.rowText,
									{
										color: isDone || isCurrent ? colors.text : colors.textMuted,
									},
								]}
							>
								{t(key)}
							</Text>
						</View>
					);
				})}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	wrap: { alignItems: "center", gap: 16, paddingTop: 12 },
	title: { fontSize: 20, fontWeight: "800", textAlign: "center" },
	card: {
		width: "100%",
		maxWidth: 440,
		borderWidth: 1,
		borderRadius: 16,
		padding: 16,
		gap: 14,
	},
	row: { flexDirection: "row", alignItems: "center", gap: 12 },
	mark: {
		width: 26,
		height: 26,
		borderRadius: 13,
		borderWidth: 2,
		alignItems: "center",
		justifyContent: "center",
	},
	rowText: { fontSize: 15, fontWeight: "600" },
});
