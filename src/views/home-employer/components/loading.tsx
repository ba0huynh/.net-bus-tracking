import { Animated, ScrollView, StyleSheet } from "react-native";
import { USE_NATIVE_DRIVER } from "@/common/constants/animation";
import { shadow } from "@/common/styles/shadow";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

function JobCardSkeleton({ pulse }: { pulse: Animated.Value }) {
	const { colors } = useTheme();
	// Using the border color as the skeleton base makes it adaptive
	const skeletonBase = { backgroundColor: colors.border, opacity: pulse };

	return (
		<View surface="surface" style={skeletonStyles.card}>
			<View surface="transparent" style={skeletonStyles.top}>
				<View surface="transparent" style={skeletonStyles.row}>
					<Animated.View style={[skeletonStyles.avatar, skeletonBase]} />
					<Animated.View style={[skeletonStyles.titleShort, skeletonBase]} />
				</View>
				<Animated.View style={[skeletonStyles.titleLong, skeletonBase]} />
				<Animated.View
					style={[skeletonStyles.line, { width: "100%" }, skeletonBase]}
				/>
				<Animated.View
					style={[skeletonStyles.line, { width: "83%" }, skeletonBase]}
				/>
				<Animated.View
					style={[skeletonStyles.line, { width: "67%" }, skeletonBase]}
				/>
			</View>
			<View
				surface="transparent"
				style={[skeletonStyles.footer, { borderTopColor: colors.border }]}
			>
				<Animated.View style={[skeletonStyles.footerLabel, skeletonBase]} />
				<View surface="transparent" style={skeletonStyles.footerBtns}>
					<Animated.View style={[skeletonStyles.footerBtn, skeletonBase]} />
					<Animated.View style={[skeletonStyles.footerBtn, skeletonBase]} />
				</View>
			</View>
		</View>
	);
}

export default function HomeEmployerLoading() {
	const { colors } = useTheme();
	const pulse = new Animated.Value(0.4);
	Animated.loop(
		Animated.sequence([
			Animated.timing(pulse, {
				toValue: 0.8,
				duration: 800,
				useNativeDriver: USE_NATIVE_DRIVER,
			}),
			Animated.timing(pulse, {
				toValue: 0.4,
				duration: 800,
				useNativeDriver: USE_NATIVE_DRIVER,
			}),
		]),
	).start();

	const skeletonBase = { backgroundColor: colors.border, opacity: pulse };

	return (
		<ScrollView contentContainerStyle={loadingStyles.container}>
			<View surface="transparent" style={loadingStyles.header}>
				<Animated.View style={[loadingStyles.headerTitle, skeletonBase]} />
				<Animated.View style={[loadingStyles.headerSub, skeletonBase]} />
			</View>

			<View surface="transparent" style={loadingStyles.filterRow}>
				<Animated.View style={[loadingStyles.filterMain, skeletonBase]} />
				<Animated.View style={[loadingStyles.filterSecondary, skeletonBase]} />
			</View>

			<View surface="transparent" style={loadingStyles.grid}>
				{[...Array(3)].map((_, i) => (
					<JobCardSkeleton key={i} pulse={pulse} />
				))}
			</View>
		</ScrollView>
	);
}

const skeletonStyles = StyleSheet.create({
	card: {
		padding: 16,
		borderRadius: 16,
		minHeight: 220,
		justifyContent: "space-between",
		elevation: 2,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 2,
			opacity: 0.05,
			blur: 8,
		}),
	},
	top: { gap: 10 },
	row: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 },
	avatar: { width: 40, height: 40, borderRadius: 20 },
	titleShort: { height: 14, width: "33%", borderRadius: 6 },
	titleLong: { height: 18, width: "75%", borderRadius: 6 },
	line: { height: 12, borderRadius: 6 },
	footer: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginTop: 16,
		paddingTop: 12,
		borderTopWidth: 1,
	},
	footerLabel: { height: 14, width: "25%", borderRadius: 6 },
	footerBtns: { flexDirection: "row", gap: 8 },
	footerBtn: { height: 32, width: 72, borderRadius: 8 },
});

const loadingStyles = StyleSheet.create({
	container: { padding: 16, gap: 20, paddingBottom: 32 },
	header: { gap: 8 },
	headerTitle: { height: 28, width: "40%", borderRadius: 8 },
	headerSub: { height: 16, width: "60%", borderRadius: 6 },
	filterRow: { flexDirection: "row", gap: 12 },
	filterMain: { flex: 1, height: 40, borderRadius: 8 },
	filterSecondary: { width: 120, height: 40, borderRadius: 8 },
	grid: { gap: 16 },
});
