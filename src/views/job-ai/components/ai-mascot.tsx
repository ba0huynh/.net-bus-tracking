import { Image, type ImageStyle, type StyleProp } from "react-native";

/** The art is 1104×600; the box keeps that shape at any width. */
const RATIO = 1104 / 600;

/**
 * Flingo sorting a photo, a chat message and a PDF into a job card with
 * its shifts. Source: design/mascot/final/poses/be-dong-ho-sap-xep-viec.svg.
 */
export default function AiMascot({
	width = 360,
	style,
}: {
	width?: number;
	style?: StyleProp<ImageStyle>;
}) {
	return (
		<Image
			source={require("@/../assets/images/mascot-ai-job-assistant.png")}
			style={[{ width, height: width / RATIO, alignSelf: "center" }, style]}
			resizeMode="contain"
			accessibilityIgnoresInvertColors
		/>
	);
}
