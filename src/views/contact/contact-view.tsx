import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
	Facebook,
	FileText,
	Globe,
	LifeBuoy,
	Mail,
	MessageSquarePlus,
	MessageSquareWarning,
	PhoneCall,
	Scale,
	ScrollText,
	Shield,
} from "lucide-react-native";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	Linking,
	Modal,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import {
	privacyPolicyUrl,
	termsOfServiceUrl,
} from "@/common/functions/privacy-policy-url";
import {
	COMPLAINT_PROCESS_URL,
	OPERATING_RULES_URL,
	POLICIES_URL,
} from "@/constants/policy-links";
import Header from "@/components/Header";
import { FeedbackModal } from "@/components/modals/FeedBack";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAppLinksStore } from "@/features/init/app-links.store";
import { useTheme } from "@/hooks/contexts/theme.context";

type ContactRow = {
	label: string;
	handle?: string;
	url: string;
	color: string;
	bg: string;
	icon: React.ReactNode;
};

const SOCIALS: ContactRow[] = [
	{
		label: "Zalo",
		url: "https://zalo.me/g/hxslvt299",
		color: "#0068FF",
		bg: "#E6F0FF",
		icon: (
			<Image
				source="https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Icon_of_Zalo.svg/3840px-Icon_of_Zalo.svg.png"
				style={{ width: 24, height: 24 }}
				contentFit="contain"
				priority="high"
			/>
		),
	},
	{
		label: "Facebook",
		url: "https://www.facebook.com/share/1aDfxmcPt5/",
		color: "#1877F2",
		bg: "#E7F0FD",
		icon: <Facebook color="#1877F2" />,
	},
	{
		label: "Website",
		url: "https://jobfling.com",
		color: "#F97316",
		bg: "#FEF3E8",
		icon: <Globe color="#F97316" />,
	},
];

/** Shown until init answers, or when the `support_email` setting is empty. */
const FALLBACK_SUPPORT_EMAIL = "lien-he@jobfling.com";

/**
 * The email and phone rows, from the `support_email` / `support_hotline`
 * business settings so they change without a release. No hotline set means
 * no phone row.
 */
function supportRows(
	email: string | null,
	hotline: string | null,
): ContactRow[] {
	const mail = email || FALLBACK_SUPPORT_EMAIL;
	return [
		{
			label: "Email",
			handle: mail,
			url: `mailto:${mail}`,
			color: "#EA4335",
			bg: "#FDECEA",
			icon: <Mail color="#EA4335" />,
		},
		...(hotline
			? [
					{
						label: "Hotline",
						handle: hotline,
						url: `tel:${hotline.replace(/\s+/g, "")}`,
						color: "#34C759",
						bg: "#E9FAF0",
						icon: <PhoneCall color="#34C759" />,
					},
				]
			: []),
	];
}

const LEGAL = [
	{
		labelKey: "screens.userProfile.termsOfService",
		url: (_language: string) => termsOfServiceUrl(),
		color: "#6366F1",
		bg: "#EEEFFD",
		icon: <FileText color="#6366F1" size={22} />,
	},
	{
		labelKey: "screens.userProfile.privacyPolicy",
		// One URL per language on the website.
		url: privacyPolicyUrl,
		color: "#0EA5E9",
		bg: "#E0F4FD",
		icon: <Shield color="#0EA5E9" size={22} />,
	},
	// Required by Bộ Công Thương (Nghị định 248/2026/NĐ-CP).
	{
		labelKey: "screens.userProfile.operatingRules",
		url: (_language: string) => OPERATING_RULES_URL,
		color: "#10B981",
		bg: "#E7F8F2",
		icon: <ScrollText color="#10B981" size={22} />,
	},
	{
		labelKey: "screens.userProfile.complaintProcess",
		url: (_language: string) => COMPLAINT_PROCESS_URL,
		color: "#F59E0B",
		bg: "#FEF5E6",
		icon: <MessageSquareWarning color="#F59E0B" size={22} />,
	},
	{
		labelKey: "screens.userProfile.policies",
		url: (_language: string) => POLICIES_URL,
		color: "#64748B",
		bg: "#EFF2F5",
		icon: <Scale color="#64748B" size={22} />,
	},
];

function WebViewModal({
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
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	return (
		<Modal visible={visible} animationType="slide" onRequestClose={onClose}>
			<View surface="background" style={{ flex: 1, paddingTop: insets.top }}>
				<View
					surface="background"
					style={[modalStyles.header, { borderBottomColor: colors.border }]}
				>
					<TouchableOpacity
						onPress={onClose}
						style={[
							modalStyles.closeButton,
							{ backgroundColor: colors.surface },
						]}
						activeOpacity={0.7}
					>
						<Ionicons name="arrow-back" size={22} color={colors.text} />
					</TouchableOpacity>
					<Text
						variant="subheading"
						style={modalStyles.headerTitle}
						numberOfLines={1}
					>
						{title}
					</Text>
					<View surface="transparent" style={{ width: 38 }} />
				</View>
				<WebView source={{ uri: url }} style={{ flex: 1 }} />
			</View>
		</Modal>
	);
}

export default function ContactView() {
	const { colors } = useTheme();
	const { t, i18n } = useTranslation();
	const [webviewUrl, setWebviewUrl] = useState<string | null>(null);
	const [webviewTitle, setWebviewTitle] = useState("");
	const [feedbackVisible, setFeedbackVisible] = useState(false);
	const supportEmail = useAppLinksStore((s) => s.supportEmail);
	const supportHotline = useAppLinksStore((s) => s.supportHotline);
	const contactRows = [
		...SOCIALS,
		...supportRows(supportEmail, supportHotline),
	];
	const handlePress = (url: string) => {
		Linking.openURL(url).catch(() => {});
	};

	const openWebView = (url: string, title: string) => {
		setWebviewTitle(title);
		setWebviewUrl(url);
	};

	return (
		<SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
			<Header />
			<ScrollView contentContainerStyle={styles.scroll}>
				{/* Header Section */}
				<View surface="transparent" style={styles.header}>
					<View surface="background" style={[styles.avatar, { borderColor: colors.border }]}>
						<Image
							style={{ width: 50, height: 50 }}
							source={require("@/../assets/icons/logo-mark.png")}
						/>
					</View>
					<Text variant="heading" style={styles.name}>
						JobFling
					</Text>
				</View>

				{/* Contact Section */}
				<Text variant="caption" style={styles.sectionLabel}>
					Liên hệ
				</Text>
				<View surface="transparent" style={styles.card}>
					{contactRows.map((s) => (
						<TouchableOpacity
								style={styles.row}
								onPress={() => handlePress(s.url)}
								activeOpacity={0.7}
							>
								<View
									surface="transparent"
									style={[styles.iconBox, { backgroundColor: s.bg }]}
								>
									{s.icon}
								</View>
								<View surface="transparent" style={styles.rowInfo}>
									<Text variant="default" style={styles.rowLabel}>
										{s.label}
									</Text>
									{s.handle && (
										<Text variant="muted" style={styles.rowHandle}>
											{s.handle}
										</Text>
									)}
								</View>
								<Text style={[styles.arrow, { color: s.color }]}>›</Text>
							</TouchableOpacity>
					))}

					{/* Support tickets: a request the team answers in the app. */}
					<TouchableOpacity
						style={styles.row}
						onPress={() => router.push("/support")}
						activeOpacity={0.7}
					>
						<View
							surface="transparent"
							style={[styles.iconBox, { backgroundColor: "#E0F2FE" }]}
						>
							<LifeBuoy color="#0284C7" size={24} />
						</View>
						<View surface="transparent" style={styles.rowInfo}>
							<Text variant="default" style={styles.rowLabel}>
								Yêu cầu hỗ trợ
							</Text>
							<Text variant="muted" style={styles.rowHandle}>
								Gửi và theo dõi yêu cầu hỗ trợ của bạn
							</Text>
						</View>
						<Text style={[styles.arrow, { color: "#0284C7" }]}>›</Text>
					</TouchableOpacity>

					{/* 3. Add Feedback Row explicitly at the end of the Contact card */}
					<TouchableOpacity
						style={styles.row}
						onPress={() => setFeedbackVisible(true)}
						activeOpacity={0.7}
					>
						<View
							surface="transparent"
							style={[styles.iconBox, { backgroundColor: "#F3E8FF" }]}
						>
							<MessageSquarePlus color="#A855F7" size={24} />
						</View>
						<View surface="transparent" style={styles.rowInfo}>
							<Text variant="default" style={styles.rowLabel}>
								Góp ý ứng dụng
							</Text>
							<Text variant="muted" style={styles.rowHandle}>
								Giúp JobFling hoàn thiện hơn
							</Text>
						</View>
						<Text style={[styles.arrow, { color: "#A855F7" }]}>›</Text>
					</TouchableOpacity>
				</View>

				{/* Legal Section */}
				<Text
					variant="caption"
					style={[styles.sectionLabel, { marginTop: 28 }]}
				>
					{t("screens.userProfile.sectionLegal")}
				</Text>
				<View surface="transparent" style={styles.card}>
					{LEGAL.map((item) => (
						<TouchableOpacity
							key={item.labelKey}
							style={styles.row}
							onPress={() =>
								openWebView(item.url(i18n.language), t(item.labelKey))
							}
							activeOpacity={0.7}
						>
							<View
								surface="transparent"
								style={[styles.iconBox, { backgroundColor: item.bg }]}
							>
								{item.icon}
							</View>
							<View surface="transparent" style={styles.rowInfo}>
								<Text variant="default" style={styles.rowLabel}>
									{t(item.labelKey)}
								</Text>
							</View>
							<Text style={[styles.arrow, { color: item.color }]}>›</Text>
						</TouchableOpacity>
					))}
				</View>

				<Text variant="caption" style={styles.footer}>
					© {new Date().getFullYear()} JobFling. All rights reserved.
				</Text>
			</ScrollView>

			{/* 4. Modals */}
			{webviewUrl && (
				<WebViewModal
					visible={!!webviewUrl}
					url={webviewUrl}
					title={webviewTitle}
					onClose={() => setWebviewUrl(null)}
				/>
			)}

			<FeedbackModal
				visible={feedbackVisible}
				onClose={() => setFeedbackVisible(false)}
			/>
		</SafeAreaView>
	);
}

const modalStyles = StyleSheet.create({
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingVertical: 12,
		borderBottomWidth: 1,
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
		flex: 1,
		textAlign: "center",
		marginHorizontal: 8,
	},
});

const styles = StyleSheet.create({
	safe: {
		flex: 1,
	},
	scroll: {
		paddingVertical: 20,
		paddingBottom: 40,
	},
	header: {
		alignItems: "center",
		marginBottom: 32,
		marginTop: 8,
	},
	avatar: {
		width: 80,
		height: 80,
		borderRadius: 40,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 12,
		borderWidth: 1,
	},
	name: {
		fontSize: 22,
		marginBottom: 4,
	},
	sectionLabel: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 1,
		marginBottom: 10,
		paddingHorizontal: 20,
	},
	card: {
		width: "100%",
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 20,
		paddingVertical: 14,
		width: "100%",
	},
	iconBox: {
		width: 40,
		height: 40,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
		marginRight: 14,
	},
	rowInfo: {
		flex: 1,
	},
	rowLabel: {
		fontSize: 15,
		fontWeight: "600",
		marginBottom: 2,
	},
	rowHandle: {
		fontSize: 13,
	},
	arrow: {
		fontSize: 22,
		fontWeight: "300",
		marginLeft: 8,
	},
	footer: {
		textAlign: "center",
		fontSize: 13,
		marginTop: 24,
		paddingHorizontal: 20,
	},
});
