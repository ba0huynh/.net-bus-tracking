import { useEffect, useId, useRef, useState } from "react";
import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import Animated, {
	Easing,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { descriptionToPlainText } from "@/common/functions/job-description";
import { openLink, splitLinks } from "@/common/functions/text-links";
import { FONT } from "@/common/styles/font";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/** The line height of a description, as `RenderHTML` sets it. */
const LINE_HEIGHT = 22;
/** How far up from the bottom edge the fade reaches. */
const FADE_HEIGHT = 30;
/**
 * How long the box takes to open or close: longer for a longer description, or a
 * tall one flies open in a blink and reads as a snap.
 */
const durationFor = (distance: number) =>
	Math.min(700, Math.max(300, Math.abs(distance) * 1.5));
const EASING = Easing.out(Easing.cubic);
// Reanimated skips an animation when the system asks for reduced motion — on
// Windows that is "Show animations" being off, which a browser reports — and the
// box would just snap. Opening a description is not the kind of motion that
// setting is meant to remove.
const MOTION = ReduceMotion.Never;

/**
 * The start of a job's description, as it is written: its own lines and blank
 * lines, not run together into one. Shows the first `lines` lines, and when
 * there is more, fades the last of them out.
 *
 * Plain text, so the cut is always exactly on a line — HTML paragraphs carry
 * margins, which would put "three lines" somewhere else.
 */
export default function DescriptionPreview({
	html,
	lines = 3,
	fadeColor,
	expanded = false,
	onOverflowChange,
	style,
}: {
	html: string | null | undefined;
	lines?: number;
	/** What the fade ends in: the surface the text sits on. */
	fadeColor?: string;
	/** Show every line instead of the first `lines`. */
	expanded?: boolean;
	/** Told when the text turns out to be longer (or not) than `lines`. */
	onOverflowChange?: (overflowing: boolean) => void;
	style?: StyleProp<ViewStyle>;
}) {
	const { colors } = useTheme();
	const [overflowing, setOverflowing] = useState(false);
	// The text's own height, once measured. Until then the box is simply capped.
	const [naturalHeight, setNaturalHeight] = useState<number | null>(null);
	const limit = lines * LINE_HEIGHT;
	const height = useSharedValue(limit);
	const fade = useSharedValue(1);
	const measured = useRef(false);
	const target =
		naturalHeight === null
			? limit
			: expanded
				? naturalHeight
				: Math.min(naturalHeight, limit);
	useEffect(() => {
		// The first measurement is not a change: jump, do not grow from the cap.
		if (!measured.current && naturalHeight !== null) {
			measured.current = true;
			height.value = target;
			fade.value = expanded ? 0 : 1;
			return;
		}
		const duration = durationFor(target - height.value);
		height.value = withTiming(target, {
			duration,
			easing: EASING,
			reduceMotion: MOTION,
		});
		fade.value = withTiming(expanded ? 0 : 1, {
			duration,
			easing: EASING,
			reduceMotion: MOTION,
		});
	}, [target, expanded, naturalHeight, height, fade]);
	const boxStyle = useAnimatedStyle(() => ({ height: height.value }));
	const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
	// Ids are global on a web page; ":" is not allowed in `url(#…)`.
	const gradientId = `fade${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
	// A description that starts with blank lines would waste the preview on them.
	const text = descriptionToPlainText(html).replace(/^\n+/, "");
	if (!text.trim()) return null;

	const color = fadeColor ?? colors.surface;
	return (
		<Animated.View style={[boxStyle, styles.clip, style]}>
			{/* Absolute, so the layout engine does not squeeze the text into the box:
			    on a phone a child of a fixed-height box is measured "at most" that
			    tall, and it would never look longer than the box. */}
			<View surface="transparent" style={styles.measure}>
				<Text
					// Natural height, even though the box around it is shorter: that
					// is how it is known there is more than fits.
					onLayout={(e) => {
						const over = e.nativeEvent.layout.height > limit + 1;
						setOverflowing(over);
						setNaturalHeight(e.nativeEvent.layout.height);
						onOverflowChange?.(over);
					}}
					selectable
					style={[styles.text, { color: colors.text }]}
				>
					{splitLinks(text).map(({ text: run, url }, index) =>
						url ? (
							<Text
								// biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed string
								key={index}
								onPress={(event) => {
									// On the web the click would also reach the card.
									event?.stopPropagation?.();
									openLink(url);
								}}
								style={[styles.link, { color: colors.primary }]}
							>
								{run}
							</Text>
						) : (
							run
						),
					)}
				</Text>
			</View>
			{overflowing && (
				<Animated.View pointerEvents="none" style={[styles.fade, fadeStyle]}>
					<Svg width="100%" height={FADE_HEIGHT}>
						<Defs>
							<LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
								<Stop offset="0" stopColor={color} stopOpacity={0} />
								<Stop offset="1" stopColor={color} stopOpacity={1} />
							</LinearGradient>
						</Defs>
						<Rect
							x="0"
							y="0"
							width="100%"
							height="100%"
							fill={`url(#${gradientId})`}
						/>
					</Svg>
				</Animated.View>
			)}
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	clip: { overflow: "hidden" },
	measure: { position: "absolute", top: 0, left: 0, right: 0 },
	text: {
		fontFamily: FONT.regular,
		fontSize: 14,
		lineHeight: LINE_HEIGHT,
	},
	link: { textDecorationLine: "underline" },
	// Over the text, but not in the way of a touch.
	fade: {
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 0,
		pointerEvents: "none",
	},
});
