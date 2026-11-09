import type React from "react";
import { createContext, type ReactNode, useContext, useEffect } from "react";
import { Keyboard, Platform } from "react-native";
import {
	type SharedValue,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";

interface KeyboardContextInterface {
	keyboardHeight: SharedValue<number>;
}

const KeyboardContext = createContext<KeyboardContextInterface | undefined>(
	undefined,
);
const fallbackKeyboardHeight = { value: 0 } as SharedValue<number>;

export const useKeyboard = (): KeyboardContextInterface => {
	const context = useContext(KeyboardContext);
	return context || { keyboardHeight: fallbackKeyboardHeight };
};

interface KeyboardContextProps {
	children: ReactNode;
}

export const KeyboardProvider: React.FC<KeyboardContextProps> = ({
	children,
}) => {
	const keyboardHeight = useSharedValue(0);

	useEffect(() => {
		const showEvent =
			Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
		const hideEvent =
			Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

		const showListener = Keyboard.addListener(showEvent, (e) => {
			// iOS naturally dictates its own animation context; Android needs a tiny window transition duration
			keyboardHeight.value = withTiming(e.endCoordinates.height, {
				duration: Platform.OS === "ios" ? e.duration : 200,
			});
		});

		const hideListener = Keyboard.addListener(hideEvent, (e) => {
			keyboardHeight.value = withTiming(0, {
				duration: Platform.OS === "ios" ? e.duration : 200,
			});
		});

		return () => {
			showListener.remove();
			hideListener.remove();
		};
	}, [keyboardHeight]);

	return (
		<KeyboardContext.Provider value={{ keyboardHeight }}>
			{children}
		</KeyboardContext.Provider>
	);
};
