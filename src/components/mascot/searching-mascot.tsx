import LottieView from "lottie-react-native";
import { type StyleProp, View, type ViewStyle } from "react-native";

/**
 * Flingo, the JobFling mascot, scanning with a magnifying glass — a 2 s
 * loop for "we are looking for jobs". The source art lives in design/mascot.
 *
 * The animation sits in a box of its own size. On web the player draws onto a
 * canvas that ignores the style it is given and grows to its container, which
 * filled the whole screen; the fixed, clipped box is what keeps it in bounds.
 */
export default function SearchingMascot({
	size = 160,
	style,
}: {
	size?: number;
	style?: StyleProp<ViewStyle>;
}) {
	return (
		<View style={[{ width: size, height: size, overflow: "hidden" }, style]}>
			<LottieView
				source={require("@/../assets/lottie/mascot-searching.json")}
				autoPlay
				loop
				style={{ width: "100%", height: "100%" }}
			/>
		</View>
	);
}
