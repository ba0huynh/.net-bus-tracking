import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import {
	Check,
	Copy,
	type LucideIcon,
	MessageCircleMore,
	PhoneCall,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Platform, StyleSheet, TouchableOpacity } from "react-native";
import BottomSheet from "@/components/bottom-sheet";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";

const ZALO_ICON =
	"https://firebasestorage.googleapis.com/v0/b/jobslucent-511ae.firebasestorage.app/o/public%2FIcon_of_Zalo.svg.png?alt=media&token=538bef3e-3508-44ca-9423-87a58715e805";

type Props = {
	visible: boolean;
	onDismiss: () => void;
	employerId: string;
	contactNumber?: string | null;
	allowDirectMessages?: boolean;
	/**
	 * Runs before anything that leaves the app or the screen.
	 *
	 * The job card uses it to copy itself to the clipboard, so the chat opens
	 * with the job already pasteable — see EmployerInfoSection.
	 */
	onBeforeLeave?: () => Promise<void> | void;
};

/**
 * Every way to reach an employer, in one sheet.
 *
 * Shared by the job card and the job detail screen so the two cannot drift:
 * before this, the card had a chat icon next to the name and a Zalo button by
 * the phone number, and the detail screen had its own arrangement of the same
 * three things.
 *
 * The whole list always renders. What the employer has not provided comes
 * through greyed out with a line saying why, rather than missing — an absent
 * row reads the same as a feature the app does not have.
 */
export default function ContactSheet({
	visible,
	onDismiss,
	employerId,
	contactNumber,
	allowDirectMessages = false,
	onBeforeLeave,
}: Props) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const {
		state: { auth },
		showAuthModal,
	} = useAuth();
	const [copySuccess, setCopySuccess] = useState(false);

	const hasPhone = !!contactNumber;

	const handleChat = async () => {
		if (!auth) return showAuthModal();
		try {
			await onBeforeLeave?.();
		} catch (e) {
			console.warn("Failed before leaving:", e);
		}
		router.push(`/chat/join/${employerId}`);
	};

	const handleZalo = async () => {
		if (!contactNumber) return;
		const cleanPhone = contactNumber.replace(/\D/g, "");
		const zaloUrl = `https://zalo.me/${cleanPhone || contactNumber}`;

		if (Platform.OS === "web") {
			if (typeof window !== "undefined") {
				const opened = window.open(zaloUrl, "_blank", "noopener,noreferrer");
				if (!opened) {
					window.location.href = zaloUrl;
				}
			} else {
				Linking.openURL(zaloUrl).catch(() => {});
			}
			return;
		}

		try {
			await onBeforeLeave?.();
		} catch (e) {
			console.warn("Failed before leaving:", e);
		}

		Linking.openURL(zaloUrl).catch((err) => {
			console.warn("Failed to open Zalo URL:", err);
		});
	};

	// `tel:` rather than a router push: this hands off to the dialler, it is not
	// a route in the app.
	const handleCall = () => {
		if (contactNumber) {
			const cleanPhone = contactNumber.replace(/[^\d+]/g, "");
			Linking.openURL(`tel:${cleanPhone || contactNumber}`).catch(() => {});
		}
	};

	const handleCopy = async () => {
		if (!contactNumber) return;
		await Clipboard.setStringAsync(contactNumber);
		setCopySuccess(true);
		setTimeout(() => setCopySuccess(false), 2000);
	};

	const options: {
		key: string;
		label: string;
		icon?: LucideIcon;
		image?: string;
		disabled: boolean;
		/** Copying stays on screen — closing would hide its own ✓ confirmation. */
		keepOpen?: boolean;
		onPress: () => void;
	}[] = [
		{
			key: "chat",
			label: t("jobCard.contactSheet.chat"),
			icon: MessageCircleMore,
			disabled: !allowDirectMessages,
			onPress: handleChat,
		},
		{
			key: "zalo",
			label: t("jobCard.chatZalo"),
			image: ZALO_ICON,
			disabled: !hasPhone,
			onPress: handleZalo,
		},
		{
			key: "call",
			label: t("jobCard.contactSheet.call"),
			icon: PhoneCall,
			disabled: !hasPhone,
			onPress: handleCall,
		},
		{
			key: "copy",
			label: t("jobCard.contactSheet.copy"),
			icon: copySuccess ? Check : Copy,
			disabled: !hasPhone,
			keepOpen: true,
			onPress: handleCopy,
		},
	];

	// Closed before the action runs, so the sheet is gone before a capture dims
	// the card behind it or a push navigates out from underneath it. Copy is the
	// exception — it has nowhere to send you and its ✓ is the only feedback.
	const run = (option: (typeof options)[number]) => {
		if (!option.keepOpen) onDismiss();
		option.onPress();
	};

	return (
		<BottomSheet visible={visible} onDismiss={onDismiss}>
			<View surface="transparent" style={styles.sheet}>
				<Text variant="subheading" style={styles.title}>
					{t("jobCard.contactSheet.title")}
				</Text>
				{!!contactNumber && (
					<Text variant="muted" style={styles.number}>
						{contactNumber}
					</Text>
				)}

				{options.map((option) => (
					<TouchableOpacity
						key={option.key}
						style={[styles.row, { borderColor: colors.border }]}
						onPress={() => run(option)}
						disabled={option.disabled}
					>
						{option.image ? (
							<Image
								source={option.image}
								style={[styles.zaloImage, option.disabled && styles.disabled]}
								contentFit="contain"
								priority="high"
							/>
						) : (
							option.icon && (
								<option.icon
									size={20}
									color={option.disabled ? colors.border : colors.textMuted}
								/>
							)
						)}
						<Text
							style={[
								styles.rowText,
								option.disabled && { color: colors.textMuted },
							]}
						>
							{option.label}
						</Text>
					</TouchableOpacity>
				))}

				{/* One line per reason, not per row: three greyed phone options share a
            single explanation rather than repeating it. */}
				{!hasPhone && (
					<Text variant="muted" style={styles.note}>
						{t("jobCard.contactSheet.noPhone")}
					</Text>
				)}
				{!allowDirectMessages && (
					<Text variant="muted" style={styles.note}>
						{t("jobCard.contactSheet.noChat")}
					</Text>
				)}
			</View>
		</BottomSheet>
	);
}

const styles = StyleSheet.create({
	sheet: {
		paddingHorizontal: 20,
		// On top of the sheet's own 12, so the title is not sitting right under
		// the rounded edge.
		paddingTop: 12,
		paddingBottom: 8,
		gap: 4,
	},
	title: {
		fontSize: 16,
		marginBottom: 2,
	},
	number: {
		fontSize: 13,
		marginBottom: 8,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 14,
		borderTopWidth: StyleSheet.hairlineWidth,
	},
	rowText: {
		fontSize: 15,
		fontWeight: "500",
	},
	note: {
		fontSize: 12,
		lineHeight: 17,
		marginTop: 10,
	},
	zaloImage: {
		width: 26,
		height: 26,
	},
	disabled: {
		opacity: 0.4,
	},
});
