import { Link } from "expo-router";
import { MessageCircleMore } from "lucide-react-native";
import {
	type Dispatch,
	type RefObject,
	type SetStateAction,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import type { ViewInstance } from "react-native";
import {
	Platform,
	Pressable,
	type View as RNView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { captureRef } from "react-native-view-shot";
import { IdVerificationStatusTypes } from "@/common/types/entity.type";
import ContactSheet from "@/components/contact-sheet";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useClipboard } from "@/hooks/contexts/clipboard.context";
import { colors } from "@/hooks/contexts/theme.context";
import type { JobSearchType } from "../search.type";

const EmployerInfoSection = ({
	job,
	cardRef,
	isCapturing,
	setIsCapturing,
}: {
	job: JobSearchType;
	isCapturing: boolean;
	cardRef: RefObject<ViewInstance | null>;
	setIsCapturing: Dispatch<SetStateAction<boolean>>;
}) => {
	const [contactOpen, setContactOpen] = useState(false);
	const {
		state: { auth },
	} = useAuth();
	const { t } = useTranslation();
	const isOwner = auth?.user.id === job.employer.id;
	const { handleCopy: handleCopyImage } = useClipboard();

	const captureCard = async () => {
		if (Platform.OS === "web") return;
		if (!cardRef.current) return;
		setIsCapturing(true);
		try {
			const base64 = await captureRef(cardRef, {
				format: "png",
				quality: 1,
				result: "base64",
			});
			await handleCopyImage(base64);
		} catch (e) {
			console.warn("Failed to capture card:", e);
		} finally {
			// In a `finally` because the flag dims the card's buttons: a capture that
			// throws would otherwise leave every one of them faded and disabled.
			setIsCapturing(false);
		}
	};

	return (
		<View style={styles.employerSection}>
			{/* `asChild` hands the child an `onPress`, so the child has to be
          something that takes one. It used to be a plain View, which silently
          ignores it — the avatar looked tappable and did nothing. */}
			<Link asChild href={`/employers/${job.employer.id}`}>
				<Pressable style={styles.employerImageWrapper}>
					<Image
						source={isOwner ? auth.user.image : job.employer.image}
						style={styles.employerImage}
					/>
				</Pressable>
			</Link>

			<View style={styles.employerInfo}>
				<View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
					<Link asChild href={`/employers/${job.employer.id}`}>
						<Pressable hitSlop={6}>
							<Text style={styles.employerName}>
								{isOwner ? auth?.user.name : job.employer.name}
							</Text>
						</Pressable>
					</Link>
				</View>
				{/* The number itself lives in the contact sheet, which shows it under
            the heading and offers copying — on the card the pill is the whole
            point, and the number beside it was a second thing to read. */}
				<View style={styles.contactSection}>
					{!isOwner && (
						<TouchableOpacity
							onPress={() => setContactOpen(true)}
							disabled={isCapturing}
							style={[styles.contactButton, isCapturing && styles.capturing]}
						>
							<MessageCircleMore size={14} color={colors.primary} />
							<Text style={styles.contactButtonText}>
								{t("jobCard.contact")}
							</Text>
						</TouchableOpacity>
					)}
				</View>
			</View>

			<ContactSheet
				visible={contactOpen}
				onDismiss={() => setContactOpen(false)}
				employerId={job.employer.id}
				contactNumber={job.contactNumber}
				allowDirectMessages={job.employer.allowDirectMessages}
				// The card copies itself to the clipboard before the chat or Zalo
				// opens, so the employer gets a message that says which job it is about.
				onBeforeLeave={captureCard}
			/>
		</View>
	);
};

export default EmployerInfoSection;

const styles = StyleSheet.create({
	employerSection: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		marginBottom: 8,
		paddingRight: 40,
	},
	verifiedBadge: {
		position: "absolute",
		top: -4,
		right: -4,
		backgroundColor: "#fff",
		borderRadius: 99,
		padding: 1,
	},
	employerImage: {
		width: 48,
		height: 48,
		borderRadius: 24,
	},
	employerImageWrapper: {
		position: "relative",
	},
	employerInfo: {
		flex: 1,
	},
	employerName: {
		fontSize: 16,
		fontWeight: "600",
		marginBottom: 4,
	},
	contactSection: {
		gap: 6,
		flexDirection: "row",
		alignItems: "center",
	},
	contactButton: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 10,
		paddingVertical: 5,
		borderRadius: 999,
		backgroundColor: colors.primaryMuted,
	},
	contactButtonText: {
		fontSize: 13,
		fontWeight: "600",
		color: colors.primary,
	},
	// Shared by every button in this row, so they fade together while the card is
	// captured instead of one of them staying lit.
	capturing: {
		opacity: 0.4,
	},
});
