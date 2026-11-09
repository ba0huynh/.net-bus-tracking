import type React from "react";
import { createContext, useContext } from "react";

/** The app has one (light) theme: the spec asks for no dark mode. */
export const colors = {
	primary: "#005ac8",
	danger: "#FF3B30",
	primaryMuted: "#f0f4f9",
	primarySubtle: "#dbeafe",
	success: "#10B981",
	warning: "#F59E0B",
};

export const lightColors = {
	...colors,
	background: "#FFFFFF",
	surface: "#F5F5F5",
	text: "#111827",
	textMuted: "#6B7280",
	border: "#E5E7EB",
	success: "#16a34a",
	successSubtle: "#f0fdf4",
	danger: "#ef4444",
	dangerSubtle: "#fef2f2",
	primary: "#0284c7",
	primarySubtle: "#e0f2fe",
};

export type Colors = typeof lightColors;

interface ThemeContextValue {
	colors: Colors;
}

const ThemeContext = createContext<ThemeContextValue>({ colors: lightColors });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	return (
		<ThemeContext.Provider value={{ colors: lightColors }}>
			{children}
		</ThemeContext.Provider>
	);
}

export function useTheme() {
	return useContext(ThemeContext);
}
