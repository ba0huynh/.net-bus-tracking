import AsyncStorage from "@react-native-async-storage/async-storage";
import type React from "react";
import { createContext, useContext, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

export const colors = {
	primary: "#005ac8",
	danger: "#FF3B30",
	primaryMuted: "#f0f4f9",
	primarySubtle: "#dbeafe", // add this
	success: "#10B981", // Standard Emerald Green (Tailwind-style)
	warning: "#F59E0B", // Standard Amber (Good for 'Pending' states)
};
export const lightColors = {
	...colors,
	background: "#FFFFFF",
	surface: "#F5F5F5",
	text: "#111827",
	textMuted: "#6B7280",
	border: "#E5E7EB",
	success: "#16a34a",
	successSubtle: "#f0fdf4", // Light green background
	danger: "#ef4444",
	dangerSubtle: "#fef2f2", // Light red background
	primary: "#0284c7",
	primarySubtle: "#e0f2fe", // Light blue background
};

export const darkColors = {
	...lightColors,
	background: "#0F0F0F",
	primaryMuted: "#1e252e",
	primarySubtle: "#1a2a3f",
	surface: "#1C1C1E",
	text: "#F9FAFB",
	textMuted: "#9CA3AF",
	border: "#2C2C2E",
	success: "#22c55e",
	successSubtle: "#052e16", // Dark green background for dark mode
	danger: "#ef4444",
	dangerSubtle: "#450a0a", // Dark red background for dark mode
	primary: "#38bdf8",
};

export type Colors = typeof lightColors;

interface ThemeContextValue {
	mode: ThemeMode;
	isDark: boolean;
	colors: Colors;
	setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const THEME_KEY = "app_theme_mode";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const [mode, setModeState] = useState<ThemeMode>("light");
	const [isLoaded, setIsLoaded] = useState(false);

	// Rehydrate on mount
	useEffect(() => {
		// Loaded either way: a storage error used to leave isLoaded false, and
		// with it the whole app rendering nothing behind the splash.
		AsyncStorage.getItem(THEME_KEY)
			.then((saved) => {
				if (saved === "light" || saved === "dark") {
					setModeState(saved);
				}
			})
			.catch(() => {})
			.finally(() => setIsLoaded(true));
	}, []);

	// Persist whenever mode changes (skip the initial default)
	const setMode = async (newMode: ThemeMode) => {
		setModeState(newMode);
		await AsyncStorage.setItem(THEME_KEY, newMode);
	};

	const isDark = mode === "dark";
	const colors = isDark ? darkColors : lightColors;

	// Avoid a flash of wrong theme on launch
	if (!isLoaded) return null;

	return (
		<ThemeContext.Provider value={{ mode, isDark, colors, setMode }}>
			{children}
		</ThemeContext.Provider>
	);
}

export function useTheme() {
	const ctx = useContext(ThemeContext);
	if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
	return ctx;
}
