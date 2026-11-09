import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
	ActivityIndicator,
	Modal,
	Platform,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "../ui/text";
import View from "../ui/view";

interface PolicyWebViewModalProps {
	visible: boolean;
	url: string;
	title: string;
	onClose: () => void;
}

export default function PolicyWebViewModal({
	visible,
	url,
	title,
	onClose,
}: PolicyWebViewModalProps) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const [loading, setLoading] = useState(true);

	if (!visible) return null;

	return (
		<Modal visible={visible} animationType="slide" onRequestClose={onClose}>
			<View
				surface="background"
				style={[styles.container, { paddingTop: insets.top }]}
			>
				<View
					surface="background"
					style={[styles.header, { borderBottomColor: colors.border }]}
				>
					<TouchableOpacity
						onPress={onClose}
						style={[styles.closeButton, { backgroundColor: colors.surface }]}
						activeOpacity={0.7}
					>
						<Ionicons name="arrow-back" size={22} color={colors.text} />
					</TouchableOpacity>
					<Text
						variant="subheading"
						style={styles.headerTitle}
						numberOfLines={1}
					>
						{title}
					</Text>
					<View surface="transparent" style={styles.headerSpacer} />
				</View>

				<View surface="transparent" style={styles.webContainer}>
					{Platform.OS !== "web" ? (
						<WebView
							source={{ uri: url }}
							style={styles.webView}
							onLoadStart={() => setLoading(true)}
							onLoadEnd={() => setLoading(false)}
						/>
					) : null}

					{loading && (
						<ActivityIndicator
							size="small"
							color={colors.primary}
							style={styles.loader}
						/>
					)}
				</View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingVertical: 12,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	closeButton: {
		width: 38,
		height: 38,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	headerTitle: {
		fontSize: 16,
		fontWeight: "600",
		flex: 1,
		textAlign: "center",
		marginHorizontal: 8,
	},
	headerSpacer: {
		width: 38,
	},
	webContainer: {
		flex: 1,
	},
	webView: {
		flex: 1,
	},
	loader: {
		position: "absolute",
		top: "50%",
		alignSelf: "center",
	},
});
