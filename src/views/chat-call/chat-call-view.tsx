import {
	type LucideIcon,
	Mic,
	MicOff,
	Phone,
	PhoneOff,
	User,
	Volume2,
	VolumeX,
} from "lucide-react-native";
import { Platform, StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import useChatCallView, { formatCallDuration } from "./chat-call-view.hook";

export default function ChatCallView() {
	const { t } = useTranslate("view:chatCall.");
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const {
		peerName,
		peerImage,
		status,
		endedReason,
		duration,
		error,
		isMuted,
		isSpeakerOn,
		handleAccept,
		handleEnd,
		toggleMute,
		toggleSpeaker,
	} = useChatCallView();

	const ERROR_LABELS: Record<string, string> = {
		microphone: "microphoneDenied",
		ended: "ended",
		failed: "failed",
	};
	const END_LABELS: Record<string, string> = {
		declined: "declinedByThem",
		unanswered: "noAnswer",
		remoteEnded: "endedByThem",
	};
	const statusLabel = endedReason
		? t(END_LABELS[endedReason] ?? "ended")
		: error
			? t(ERROR_LABELS[error] ?? "failed")
			: status === "active"
				? formatCallDuration(duration)
				: t(status);

	return (
		<View
			style={[
				styles.container,
				{ paddingTop: insets.top + 48, paddingBottom: insets.bottom + 48 },
			]}
		>
			{/* Who is on the other end */}
			<View surface="transparent" style={styles.identity}>
				{peerImage ? (
					<Image source={peerImage} style={styles.avatar} />
				) : (
					<View
						surface="transparent"
						style={[
							styles.avatar,
							styles.avatarFallback,
							{ backgroundColor: colors.primarySubtle },
						]}
					>
						<User size={48} color={colors.primary} />
					</View>
				)}

				<Text variant="heading" style={styles.name} numberOfLines={1}>
					{peerName ?? t("unknown")}
				</Text>
				<Text
					variant={error ? "error" : "muted"}
					style={[styles.status, error ? { fontSize: 15 } : null]}
				>
					{statusLabel}
				</Text>
			</View>

			{/* Controls. None once it is over — the screen is about to close,
                and a button that outlives the call only invites a dead tap. */}
			{endedReason ? null : error ? (
				<View surface="transparent" style={styles.actions}>
					<CallAction
						Icon={PhoneOff}
						label={t("close")}
						color="#ffffff"
						background={colors.danger}
						onPress={handleEnd}
					/>
				</View>
			) : status === "incoming" ? (
				<View surface="transparent" style={styles.actions}>
					<CallAction
						Icon={PhoneOff}
						label={t("decline")}
						color="#ffffff"
						background={colors.danger}
						onPress={handleEnd}
					/>
					<CallAction
						Icon={Phone}
						label={t("accept")}
						color="#ffffff"
						background={colors.success}
						onPress={handleAccept}
					/>
				</View>
			) : (
				<View surface="transparent" style={styles.actions}>
					<CallAction
						Icon={isMuted ? MicOff : Mic}
						label={isMuted ? t("unmute") : t("mute")}
						color={isMuted ? colors.primary : colors.text}
						background={isMuted ? colors.primarySubtle : colors.surface}
						borderColor={colors.border}
						onPress={toggleMute}
					/>
					<CallAction
						Icon={PhoneOff}
						label={t("end")}
						color="#ffffff"
						background={colors.danger}
						onPress={handleEnd}
					/>
					{/* Earpiece or speaker is a phone choice; a browser plays
                        through whatever the computer is set to. */}
					{Platform.OS !== "web" && (
						<CallAction
							Icon={isSpeakerOn ? Volume2 : VolumeX}
							label={t("speaker")}
							color={isSpeakerOn ? colors.primary : colors.text}
							background={isSpeakerOn ? colors.primarySubtle : colors.surface}
							borderColor={colors.border}
							onPress={toggleSpeaker}
						/>
					)}
				</View>
			)}
		</View>
	);
}

function CallAction({
	Icon,
	label,
	color,
	background,
	borderColor,
	onPress,
}: {
	Icon: LucideIcon;
	label: string;
	color: string;
	background: string;
	borderColor?: string;
	onPress: () => void;
}) {
	return (
		<View surface="transparent" style={styles.action}>
			<TouchableOpacity
				onPress={onPress}
				activeOpacity={0.7}
				accessibilityRole="button"
				accessibilityLabel={label}
				style={[
					styles.actionButton,
					{ backgroundColor: background },
					borderColor ? { borderWidth: 1, borderColor } : null,
				]}
			>
				<Icon size={26} color={color} />
			</TouchableOpacity>
			<Text variant="muted" style={styles.actionLabel}>
				{label}
			</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		justifyContent: "space-between",
		alignItems: "center",
		paddingHorizontal: 24,
	},
	identity: {
		alignItems: "center",
		gap: 8,
	},
	avatar: {
		width: 120,
		height: 120,
		borderRadius: 60,
		marginBottom: 16,
	},
	avatarFallback: {
		alignItems: "center",
		justifyContent: "center",
	},
	name: {
		fontSize: 24,
		textAlign: "center",
	},
	status: {
		fontSize: 15,
	},
	actions: {
		flexDirection: "row",
		alignItems: "flex-start",
		justifyContent: "center",
		gap: 32,
		width: "100%",
	},
	action: {
		alignItems: "center",
		gap: 8,
	},
	actionButton: {
		width: 64,
		height: 64,
		borderRadius: 32,
		alignItems: "center",
		justifyContent: "center",
	},
	actionLabel: {
		fontSize: 13,
	},
});
