import { useRef, useState } from "react";
import {
	FlatList,
	Image,
	type ImageSourcePropType,
	type NativeScrollEvent,
	type NativeSyntheticEvent,
	Pressable,
	StyleSheet,
	useWindowDimensions,
} from "react-native";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { type ViewMode, ViewModes } from "@/features/view-mode/view-mode.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/**
 * Four swipeable slides on one side of the app, shown the first time someone
 * uses that side. Each is a scene of Flingo with a piece of the app
 * (design/onboarding, drawn without words so one picture serves both
 * languages).
 *
 * Every claim here is something the app does today — keep it that way when
 * editing: these are the first words a new user reads.
 */
const SLIDES: Record<ViewMode, { key: string; image: ImageSourcePropType }[]> =
	{
		[ViewModes.Worker]: [
			{
				key: "find",
				image: require("@/../assets/images/onboarding-worker-find.png"),
			},
			{
				key: "schedule",
				image: require("@/../assets/images/onboarding-worker-schedule.png"),
			},
			{
				key: "safe",
				image: require("@/../assets/images/onboarding-worker-safe.png"),
			},
			{
				key: "pay",
				image: require("@/../assets/images/onboarding-worker-pay.png"),
			},
		],
		[ViewModes.Employer]: [
			{
				key: "post",
				image: require("@/../assets/images/onboarding-employer-post.png"),
			},
			{
				key: "people",
				image: require("@/../assets/images/onboarding-employer-people.png"),
			},
			{
				key: "trust",
				image: require("@/../assets/images/onboarding-employer-trust.png"),
			},
			{
				key: "pay",
				image: require("@/../assets/images/onboarding-employer-pay.png"),
			},
		],
	};

export default function OnboardingSlides({
	mode,
	onDone,
}: {
	mode: ViewMode;
	onDone: () => void;
}) {
	const slides = SLIDES[mode];
	const { t } = useTranslate("view:viewModeSelect.");
	const { colors } = useTheme();
	const { width } = useWindowDimensions();
	const list = useRef<FlatList>(null);
	const [index, setIndex] = useState(0);
	const isLast = index === slides.length - 1;
	const imageSize = Math.min(280, width * 0.68);

	// The page a swipe settled on, so the dots and the button follow a swipe as
	// well as a tap.
	function onScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
		const page = Math.round(event.nativeEvent.contentOffset.x / width);
		if (page !== index) setIndex(page);
	}

	function next() {
		if (isLast) return onDone();
		const page = index + 1;
		list.current?.scrollToIndex({ index: page, animated: true });
		setIndex(page);
	}

	return (
		<View surface="transparent" style={styles.root}>
			<View surface="transparent" style={styles.top}>
				{!isLast && (
					<Pressable onPress={onDone} hitSlop={12} accessibilityRole="button">
						<Text style={[styles.skip, { color: colors.textMuted }]}>
							{t("skip")}
						</Text>
					</Pressable>
				)}
			</View>

			<FlatList
				ref={list}
				data={slides}
				keyExtractor={(slide) => slide.key}
				horizontal
				pagingEnabled
				bounces={false}
				showsHorizontalScrollIndicator={false}
				onMomentumScrollEnd={onScrollEnd}
				getItemLayout={(_, i) => ({
					length: width,
					offset: width * i,
					index: i,
				})}
				renderItem={({ item }) => (
					<View surface="transparent" style={[styles.slide, { width }]}>
						{/* A soft disc behind the mascot, so it sits on something rather
                than floating on a blank page. */}
						<View
							surface="transparent"
							style={[
								styles.backdrop,
								{
									width: imageSize + 24,
									height: imageSize + 24,
									borderRadius: (imageSize + 24) / 2,
									backgroundColor: colors.primary + "14",
								},
							]}
						>
							<Image
								source={item.image}
								style={{ width: imageSize, height: imageSize }}
								resizeMode="contain"
								accessibilityIgnoresInvertColors
							/>
						</View>
						<Text variant="heading" style={styles.title}>
							{t(`onboarding.${mode}.${item.key}.title`)}
						</Text>
						<Text style={[styles.body, { color: colors.textMuted }]}>
							{t(`onboarding.${mode}.${item.key}.body`)}
						</Text>
					</View>
				)}
			/>

			<View surface="transparent" style={styles.bottom}>
				<View surface="transparent" style={styles.dots}>
					{slides.map((slide, i) => (
						<View
							key={slide.key}
							surface="transparent"
							style={[
								styles.dot,
								{
									width: i === index ? 22 : 8,
									backgroundColor: i === index ? colors.primary : colors.border,
								},
							]}
						/>
					))}
				</View>
				<Button
					label={isLast ? t("start") : t("next")}
					onPress={next}
					size="lg"
					style={styles.button}
				/>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	root: { flex: 1 },
	top: {
		height: 32,
		paddingHorizontal: 24,
		alignItems: "flex-end",
		justifyContent: "center",
	},
	skip: { fontSize: 15 },
	slide: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 32,
		gap: 12,
	},
	backdrop: { alignItems: "center", justifyContent: "center" },
	title: { fontSize: 24, textAlign: "center", marginTop: 12 },
	body: { fontSize: 15, lineHeight: 22, textAlign: "center", maxWidth: 360 },
	bottom: { paddingHorizontal: 24, gap: 20 },
	dots: { flexDirection: "row", justifyContent: "center", gap: 6 },
	dot: { height: 8, borderRadius: 4 },
	button: { alignSelf: "stretch" },
});
