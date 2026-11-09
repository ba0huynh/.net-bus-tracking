import { Image, type ImageStyle, type StyleProp } from "react-native";

/**
 * Flingo waving with a blank job post and a "+" — for the employer home before
 * any job exists. Source: design/mascot/final/poses/be-dong-ho-dang-viec.svg.
 */
export default function PostJobMascot({
	size = 180,
	style,
}: {
	size?: number;
	style?: StyleProp<ImageStyle>;
}) {
	return (
		<Image
			source={require("@/../assets/images/mascot-post-job.png")}
			style={[{ width: size, height: size }, style]}
			resizeMode="contain"
			accessibilityIgnoresInvertColors
		/>
	);
}
