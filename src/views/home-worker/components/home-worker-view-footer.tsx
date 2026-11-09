import { ActivityIndicator, StyleSheet } from "react-native";
import View from "@/components/ui/view";
import AdBanner from "@/features/ads/components/ad-banner";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import { useTheme } from "@/hooks/contexts/theme.context";

const ListFooter = () => {
	const { colors } = useTheme();
	const isFullyLoaded = useJobSearchStore((state) => state.isFullyLoaded);
	return !isFullyLoaded ? (
		<View style={styles.footer}>
			<ActivityIndicator size="small" color={colors.primary} />
		</View>
	) : (
		// Only at the end of the results, and only once there is nothing more to
		// load: an ad among the cards would sit next to the buttons people are
		// tapping, which is how accidental clicks — and invalid-traffic strikes —
		// happen. The banner renders nothing until it has an ad to show.
		<AdBanner style={styles.ad} />
	);
};

export default ListFooter;

const styles = StyleSheet.create({
	footer: {
		paddingVertical: 20,
		alignItems: "center",
	},
	ad: { marginTop: 8 },
});
