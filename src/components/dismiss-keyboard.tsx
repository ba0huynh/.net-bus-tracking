import type { ReactElement } from "react";
import { Keyboard, Platform, TouchableWithoutFeedback } from "react-native";

/**
 * Tapping outside an input dismisses the keyboard — on native only.
 *
 * On web the wrapper is skipped: there is no soft keyboard to dismiss, and
 * react-native-web's TouchableWithoutFeedback reads `child.ref` to clone its
 * child, which React 19 reports as "Accessing element.ref was removed".
 */
export default function DismissKeyboard({
	children,
}: {
	children: ReactElement;
}) {
	if (Platform.OS === "web") return children;
	return (
		<TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
			{children}
		</TouchableWithoutFeedback>
	);
}
