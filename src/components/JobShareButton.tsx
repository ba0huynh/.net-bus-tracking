import { Check, Loader2, Share2 } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Share, StyleSheet, TouchableOpacity, View } from "react-native";
import Toast from "react-native-toast-message";

import { jobLink, jobShareLink } from "@/common/functions/share-link";
import { Text } from "@/components/ui/font-text";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobService from "@/services/Job";

function JobShareButton({
	jobId,
	onShare,
}: {
	jobId: string;
	onShare?: () => void;
}) {
	const { t } = useTranslation();
	const { auth } = useAuth().state;
	const [isLoading, setIsLoading] = useState(false);
	const [isCopied, setIsCopied] = useState(false);

	const handleShare = async () => {
		try {
			setIsLoading(true);
			// Anyone can share. Signed in, a share record makes the link work for a
			// private job and says who sent it; a guest has no account for one to
			// hang off, so they link to the job itself.
			const link = auth
				? jobShareLink(
						await JobService.postShare({ token: auth.session.token, jobId }),
					)
				: jobLink(jobId);
			setIsLoading(false);

			// Use native share sheet instead of clipboard
			await Share.share({ message: link, url: link });

			setIsCopied(true);
			Toast.show({
				type: "success",
				text1: t("jobShare.toast.success"),
				text2: link,
			});

			setTimeout(() => {
				setIsCopied(false);
				onShare?.();
			}, 2000);
		} catch {
			setIsLoading(false);
			Toast.show({ type: "error", text1: t("jobShare.toast.error") });
		}
	};

	const disabled = isLoading || isCopied;

	return (
		<TouchableOpacity
			onPress={handleShare}
			disabled={disabled}
			style={[styles.btn, disabled && styles.btnDisabled]}
			activeOpacity={0.7}
		>
			<View style={styles.inner}>
				{isLoading ? (
					<Loader2 size={16} color="#6b7280" />
				) : isCopied ? (
					<Check size={16} color="#16a34a" />
				) : (
					<Share2 size={16} color="#6b7280" />
				)}
				<Text style={[styles.label, isCopied && styles.labelCopied]}>
					{isCopied
						? t("jobShare.button.shared")
						: t("screens.employerPostJob.jobCard.share")}
				</Text>
			</View>
		</TouchableOpacity>
	);
}

export default JobShareButton;

const styles = StyleSheet.create({
	btn: {
		borderRadius: 6,
		paddingHorizontal: 10,
		paddingVertical: 8,
	},
	btnDisabled: {
		opacity: 0.6,
	},
	inner: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	label: {
		fontSize: 14,
		fontWeight: "500",
		color: "#374151",
	},
	labelCopied: {
		color: "#16a34a",
	},
});
