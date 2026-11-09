import { useTranslation } from "react-i18next";
import {
	type StyleProp,
	StyleSheet,
	useWindowDimensions,
	type ViewStyle,
} from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import SearchingMascot from "./searching-mascot";

/**
 * A loading state with the mascot searching, a line saying what is loading,
 * and "just a moment" under it — the app's one look for "fetching your data".
 */
export default function MascotLoading({
	title,
	subtitle,
	style,
	size: fixedSize,
}: {
	/** What is loading. Defaults to "Đang tải…" / "Loading…". */
	title?: string;
	/** Defaults to "Chỉ một chút thôi" / "Just a moment". */
	subtitle?: string;
	style?: StyleProp<ViewStyle>;
	/** A fixed size, for small places like a popup; otherwise it follows the window. */
	size?: number;
}) {
	const { t } = useTranslation();
	const { width, height } = useWindowDimensions();
	// Phones: a fixed 150. Wide (desktop web) windows: half the screen's height,
	// capped so it never crowds out what is below.
	const size =
		fixedSize ?? (width >= 768 ? Math.min(Math.round(height * 0.5), 420) : 150);
	return (
		<View surface="transparent" style={[styles.hero, style]}>
			<SearchingMascot size={size} />
			{/* Tucked into the empty margin the animation keeps for its arm sweep. */}
			<Text style={[styles.title, { marginTop: -Math.round(size * 0.15) }]}>
				{title ?? t("screens.loading.loading")}
			</Text>
			<Text variant="muted" style={styles.subtitle}>
				{subtitle ?? t("screens.jobSearchLoading.subtitle")}
			</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	hero: { alignItems: "center", paddingTop: 12, paddingBottom: 4 },
	title: { fontSize: 16, fontWeight: "700", textAlign: "center" },
	subtitle: { fontSize: 13, marginTop: 2, textAlign: "center" },
});
