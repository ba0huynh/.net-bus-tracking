import { Component, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/font-text";

import i18n from "@/i18n";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Catches a render-time crash anywhere in the app and shows something.
 *
 * Without a boundary React unmounts the whole tree when a render throws, and
 * what is left on screen is nothing at all — a plain white screen with no text,
 * no button and no way back, indistinguishable from the app being broken. The
 * App Review rejection for build 1.0.20 (33) described exactly that: "app
 * displayed blank screen after relaunch".
 *
 * A boundary cannot prevent the crash, and it is not a substitute for fixing
 * whatever threw. What it does is make the failure survivable: the user is told
 * something went wrong and can retry, and the error reaches the log with a
 * component stack instead of vanishing.
 *
 * Deliberately plain: no theme context, no translation hooks, no custom UI
 * components. Anything this screen depends on is something that could itself be
 * the thing that just failed. `i18n.t` is called directly rather than through a
 * hook, and falls back to English copy if the catalogue never loaded.
 */
export default class RootErrorBoundary extends Component<Props, State> {
	state: State = { error: null };

	static getDerivedStateFromError(error: Error): State {
		return { error };
	}

	componentDidCatch(error: Error, info: { componentStack?: string | null }) {
		console.error("[fatal] render crashed:", error, info.componentStack);
	}

	private handleRetry = () => {
		// Re-mounts the tree from here down. Enough for a crash caused by a
		// transient value — a bad response already replaced, a store since
		// rehydrated — and harmless when it is not: the boundary catches again
		// and the user is back on this screen rather than a white one.
		this.setState({ error: null });
	};

	render() {
		const { error } = this.state;
		if (!error) return this.props.children;

		const t = (key: string, fallback: string) => {
			try {
				const value = i18n.t(key);
				return !value || value === key ? fallback : value;
			} catch {
				return fallback;
			}
		};

		return (
			<View style={styles.container}>
				<Text style={styles.title}>
					{t("common.crashTitle", "Đã xảy ra lỗi")}
				</Text>
				<Text style={styles.body}>
					{t(
						"common.crashBody",
						"Ứng dụng gặp sự cố ngoài ý muốn. Vui lòng thử lại.",
					)}
				</Text>

				<Pressable
					onPress={this.handleRetry}
					accessibilityRole="button"
					style={({ pressed }) => [
						styles.button,
						pressed && styles.buttonPressed,
					]}
				>
					<Text style={styles.buttonLabel}>
						{t("common.crashRetry", "Thử lại")}
					</Text>
				</Pressable>

				{/* Only where a developer is looking. On a user's device the
                    stack says nothing useful and reads as the app leaking its
                    insides. */}
				{__DEV__ && (
					<Text style={styles.detail} selectable>
						{error.message}
					</Text>
				)}
			</View>
		);
	}
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 12,
		padding: 32,
		// Hard-coded rather than themed: the theme provider is inside this
		// boundary, so it may be the thing that failed.
		backgroundColor: "#ffffff",
	},
	title: {
		fontSize: 18,
		fontWeight: "700",
		color: "#0d1b2a",
		textAlign: "center",
	},
	body: { fontSize: 14, lineHeight: 20, color: "#5b6472", textAlign: "center" },
	button: {
		marginTop: 8,
		paddingHorizontal: 24,
		paddingVertical: 12,
		borderRadius: 12,
		backgroundColor: "#005ac8",
	},
	buttonPressed: { opacity: 0.8 },
	buttonLabel: { color: "#ffffff", fontSize: 15, fontWeight: "600" },
	detail: {
		marginTop: 16,
		fontSize: 11,
		color: "#8a929e",
		textAlign: "center",
		fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
	},
});
