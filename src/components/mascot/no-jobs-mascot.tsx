import { Image, type ImageStyle, type StyleProp } from "react-native";

/**
 * Flingo next to an empty box — for "no jobs here" (empty feed, a search
 * or filter that matched nothing). The source art lives in design/mascot.
 */
export default function NoJobsMascot({
	size = 180,
	style,
}: {
	size?: number;
	style?: StyleProp<ImageStyle>;
}) {
	return (
		<Image
			source={require("@/../assets/images/mascot-no-jobs.png")}
			style={[{ width: size, height: size }, style]}
			resizeMode="contain"
			accessibilityIgnoresInvertColors
		/>
	);
}
