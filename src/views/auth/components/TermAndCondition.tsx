import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Modal,
	StyleSheet,
	TouchableOpacity,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import WebView from "react-native-webview";
import {
	privacyPolicyUrl,
	termsOfServiceUrl,
} from "@/common/functions/privacy-policy-url";
import { Text } from "@/components/ui/font-text";
import Colors from "@/constants/Color";

function AuthWebViewModal({
	visible,
	url,
	title,
	onClose,
}: {
	visible: boolean;
	url: string;
	title: string;
	onClose: () => void;
}) {
	const insets = useSafeAreaInsets();
	const [loading, setLoading] = useState(true);

	return (
		<Modal visible={visible} animationType="slide" onRequestClose={onClose}>
			<View
				style={{ flex: 1, paddingTop: insets.top, backgroundColor: "#fff" }}
			>
				<View style={modalStyles.header}>
					<TouchableOpacity
						onPress={onClose}
						style={modalStyles.closeButton}
						activeOpacity={0.7}
					>
						<Ionicons name="arrow-back" size={22} color="#1f2937" />
					</TouchableOpacity>
					<Text style={modalStyles.headerTitle} numberOfLines={1}>
						{title}
					</Text>
					<View style={{ width: 38 }} />
				</View>

				<View style={{ flex: 1 }}>
					<WebView
						source={{ uri: url }}
						style={{ flex: 1 }}
						onLoadStart={() => setLoading(true)}
						onLoadEnd={() => setLoading(false)}
					/>
					{loading && (
						<ActivityIndicator
							size="small"
							color={Colors.primary}
							style={modalStyles.loader}
						/>
					)}
				</View>
			</View>
		</Modal>
	);
}

const modalStyles = StyleSheet.create({
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingVertical: 12,
		borderBottomWidth: 0.5,
		borderBottomColor: "#e5e7eb",
		backgroundColor: "#fff",
	},
	closeButton: {
		width: 38,
		height: 38,
		borderRadius: 10,
		backgroundColor: "#f3f4f6",
		alignItems: "center",
		justifyContent: "center",
	},
	headerTitle: {
		fontSize: 16,
		fontWeight: "600",
		color: "#1f2937",
		flex: 1,
		textAlign: "center",
		marginHorizontal: 8,
	},
	loader: {
		position: "absolute",
		top: "50%",
		alignSelf: "center",
	},
});

const TermAndCondition = () => {
	const { t, i18n } = useTranslation();
	const [webviewTitle, setWebviewTitle] = useState("");
	const [webviewUrl, setWebviewUrl] = useState<string | null>(null);

	const openLink = (url: string, title: string) => {
		setWebviewTitle(title);
		setWebviewUrl(url);
	};

	return (
		<>
			{webviewUrl && (
				<AuthWebViewModal
					visible={!!webviewUrl}
					url={webviewUrl}
					title={webviewTitle}
					onClose={() => setWebviewUrl(null)}
				/>
			)}
			<View style={styles.container}>
				<Text style={styles.termsNotice}>
					{t("screens.signup.agreeToTermsNotice")}
				</Text>
				<View style={styles.linksRow}>
					<Text
						style={styles.termsLink}
						onPress={() =>
							openLink(termsOfServiceUrl(), t("screens.signup.termsOfService"))
						}
					>
						{t("screens.signup.termsOfService")}
					</Text>
					<Text style={styles.separator}>·</Text>
					<Text
						style={styles.termsLink}
						onPress={() =>
							openLink(
								privacyPolicyUrl(i18n.language),
								t("screens.signup.privacyPolicy"),
							)
						}
					>
						{t("screens.signup.privacyPolicy")}
					</Text>
				</View>
			</View>
		</>
	);
};

export default TermAndCondition;

const styles = StyleSheet.create({
	container: {
		alignItems: "center",
		marginBottom: 24,
		paddingHorizontal: 8,
		gap: 4,
	},
	termsNotice: {
		fontSize: 12,
		color: "#9ca3af",
		textAlign: "center",
		lineHeight: 18,
		fontWeight: "500",
	},
	linksRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	separator: {
		fontSize: 12,
		color: "#d1d5db",
	},
	termsLink: {
		fontSize: 12,
		color: Colors.primary,
		fontWeight: "600",
	},
});
