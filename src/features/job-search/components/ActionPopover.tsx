import * as Clipboard from "expo-clipboard";
import * as Sharing from "expo-sharing";
import { EyeOff, Flag, MoreVertical, Share2 } from "lucide-react-native";
import {
	type Dispatch,
	type RefObject,
	type SetStateAction,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import type { ViewInstance } from "react-native";
import {
	type View as RNView,
	Share,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { captureRef } from "react-native-view-shot";
import { jobLink } from "@/common/functions/share-link";
import ReportModal from "@/components/modals/Report";
import ShareModal from "@/components/modals/Share";
import { Text } from "@/components/ui/font-text";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import { hideJob } from "../hide.service";
import type { JobSearchType } from "../search.type";

const ActionPopover = ({
	job,
	cardRef,
	isCapturing,
	setIsCapturing,
}: {
	cardRef: RefObject<ViewInstance | null>;
	job: JobSearchType;
	isCapturing: boolean;
	setIsCapturing: Dispatch<SetStateAction<boolean>>;
}) => {
	const [popoverOpen, setPopoverOpen] = useState(false);
	const [showShareModal, setShowShareModal] = useState(false);
	const [showReportModal, setShowReportModal] = useState(false);
	const { t } = useTranslation();
	const {
		token,
		showAuthModal,
		state: { auth },
	} = useAuth();
	const isOwnJob = !!auth?.user.id && auth.user.id === job.employer?.id;

	// Hiding is stored per account, so there is nothing to hide against while
	// signed out — the sign-in prompt is the honest answer rather than a card
	// that reappears on the next search.
	const handleHide = () => {
		setPopoverOpen(false);
		if (!token) return showAuthModal();
		hideJob({ job, token });
	};
	const handleOpenShare = () => {
		setPopoverOpen(false);
		setTimeout(() => setShowShareModal(true), 150);
	};

	const handleOpenReport = () => {
		setPopoverOpen(false);
		setTimeout(() => setShowReportModal(true), 150);
	};
	const handleShareLink = async () => {
		const jobUrl = jobLink(job.id);
		await Share.share({ message: jobUrl, title: job.title || undefined });
	};

	const handleCaptureImage = async () => {
		if (!cardRef.current) return;
		setIsCapturing(true);
		const uri = await captureRef(cardRef, { format: "png", quality: 1 });
		if (await Sharing.isAvailableAsync()) {
			await Sharing.shareAsync(uri, {
				mimeType: "image/png",
				dialogTitle: job.title || undefined,
			});
		}
		setIsCapturing(false);
	};

	const handleCopyImageToClipboard = async () => {
		if (!cardRef.current) return;
		setIsCapturing(true);
		const base64 = await captureRef(cardRef, {
			format: "png",
			quality: 1,
			result: "base64",
		});
		await Clipboard.setImageAsync(base64);
		setIsCapturing(false);
	};
	return (
		<View style={styles.popoverAnchor}>
			<Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
				<PopoverTrigger>
					<View style={[styles.menuButton, isCapturing && { opacity: 0.5 }]}>
						<MoreVertical size={20} color="#6B7280" />
					</View>
				</PopoverTrigger>

				<PopoverContent side="bottom" align="end" sideOffset={6}>
					<View style={styles.popoverMenu}>
						<TouchableOpacity
							style={styles.popoverItem}
							onPress={handleOpenShare}
						>
							<Share2 size={16} color="#2563EB" />
							<Text style={styles.popoverItemText}>{t("jobCard.share")}</Text>
						</TouchableOpacity>

						{!isOwnJob && (
							<>
								<View style={styles.popoverDivider} />

								<TouchableOpacity
									style={styles.popoverItem}
									onPress={handleHide}
								>
									<EyeOff size={16} color="#6B7280" />
									<Text style={styles.popoverItemText}>
										{t("jobCard.hide.job")}
									</Text>
								</TouchableOpacity>

								<View style={styles.popoverDivider} />

								<TouchableOpacity
									style={styles.popoverItem}
									onPress={handleOpenReport}
								>
									<Flag size={16} color="#EF4444" />
									<Text
										style={[
											styles.popoverItemText,
											styles.popoverItemTextDanger,
										]}
									>
										{t("jobCard.report")}
									</Text>
								</TouchableOpacity>
							</>
						)}
					</View>
				</PopoverContent>
			</Popover>
			{showShareModal && (
				<ShareModal
					visible={showShareModal}
					onClose={() => setShowShareModal(false)}
					onShareLink={handleShareLink}
					onCaptureImage={handleCaptureImage}
					onCopyImage={handleCopyImageToClipboard}
					isCapturing={isCapturing}
				/>
			)}
			{showReportModal && (
				<ReportModal
					onSubmit={async (v) => {
						if (v?.isBlocked) {
							// Everything this employer posted leaves the results, not
							// only the job the report was opened from.
							useJobSearchStore.setState((state) => ({
								jobSearch: state.jobSearch.filter(
									(j) => j.employer.id !== job.employer.id,
								),
							}));
						}
					}}
					reportUserId={job.employer.id}
					jobId={job.id}
					visible={showReportModal}
					onVisibleChange={setShowReportModal}
				/>
			)}
		</View>
	);
};

export default ActionPopover;

const styles = StyleSheet.create({
	popoverAnchor: {
		position: "absolute",
		top: 12,
		right: 12,
		zIndex: 10,
	},
	menuButton: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: "rgba(128,128,128,0.08)",
		justifyContent: "center",
		alignItems: "center",
	},
	popoverMenu: {
		minWidth: 160,
	},
	popoverItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingVertical: 10,
		paddingHorizontal: 4,
	},
	popoverItemText: {
		fontSize: 15,
		fontWeight: "500",
	},
	popoverItemTextDanger: {
		color: "#EF4444",
	},
	popoverDivider: {
		height: 1,
		backgroundColor: "rgba(128,128,128,0.15)",
		marginVertical: 2,
	},
});
