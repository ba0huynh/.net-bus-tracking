import { StyleSheet } from "react-native";
import MascotLoading from "@/components/mascot/mascot-loading";
import View from "@/components/ui/view";

/**
 * A screen's loading state: the mascot searching, with "Đang tải…" under it.
 * Every screen that waits on its data uses this, so they all look the same.
 */
const LoadingScreen = () => (
	<View style={styles.centerContainer}>
		<MascotLoading />
	</View>
);

export default LoadingScreen;

const styles = StyleSheet.create({
	centerContainer: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
	},
});
