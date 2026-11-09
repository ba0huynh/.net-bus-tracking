import { Feather } from "@expo/vector-icons";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Image, StyleSheet } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useSubmittedDocuments } from "@/features/verification/verification.query";
import { useTheme } from "@/hooks/contexts/theme.context";

type CardSet = { front: string | null; back: string | null };

/**
 * The ID card photos the user submitted: the ones waiting for review, and the
 * ones already verified — side by side for someone who sent new photos.
 *
 * Front and back only: the face video is never fetched back to the device.
 * The links are short-lived, so they are requested each time this is shown
 * rather than kept anywhere — see `useSubmittedDocuments`.
 */
export default function SubmittedIdCards({
	pendingFooter,
	approvedFooter,
}: {
	/** Under the photos waiting for review — taking them back. */
	pendingFooter?: ReactNode;
	/** Under the verified photos — deleting them. */
	approvedFooter?: ReactNode;
}) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { data: docs, isError: failed } = useSubmittedDocuments();

	// Nothing submitted is in storage — no section beats two empty frames. The
	// actions still show: they are about the account, not the files.
	if (docs && !docs.front && !docs.back && !docs.pending && !docs.approved)
		return (
			<>
				{pendingFooter}
				{approvedFooter}
			</>
		);

	// A server that sends the two sets apart: one section for each that exists.
	if (docs && (docs.pending !== undefined || docs.approved !== undefined)) {
		return (
			<>
				{/* Pending first: it is what the person is waiting on. */}
				{docs.pending && (
					<CardSection
						// "New" only beside an approved set; a first submission is just "sent".
						title={t(
							docs.approved
								? "verification.pending.newPhotosTitle"
								: "verification.pending.submittedTitle",
						)}
						badge={t("verification.pending.newPhotosBadge")}
						badgeColor={colors.primary}
						set={docs.pending}
					/>
				)}
				{pendingFooter}
				{docs.approved && (
					<CardSection
						title={t("verification.pending.approvedTitle")}
						badge={t("verification.pending.approvedBadge")}
						badgeColor={colors.success}
						set={docs.approved}
					/>
				)}
				{approvedFooter}
			</>
		);
	}

	// Loading, failed, or a server that sends one set: the actions go under it.
	return (
		<>
			<View
				surface="transparent"
				style={[styles.container, { borderColor: colors.border }]}
			>
				<Text variant="default" style={styles.title}>
					{t("verification.pending.submittedTitle")}
				</Text>

				{failed ? (
					<Text variant="muted" style={styles.message}>
						{t("verification.pending.loadFailed")}
					</Text>
				) : !docs ? (
					<View surface="transparent" style={styles.loading}>
						<ActivityIndicator color={colors.primary} />
					</View>
				) : (
					<View surface="transparent" style={styles.row}>
						<CardImage
							label={t("verification.pending.front")}
							uri={docs.front}
						/>
						<CardImage label={t("verification.pending.back")} uri={docs.back} />
					</View>
				)}
			</View>
			{pendingFooter}
			{approvedFooter}
		</>
	);
}

/** One set of photos under a title, with a badge saying where it stands. */
function CardSection({
	title,
	badge,
	badgeColor,
	set,
}: {
	title: string;
	badge: string;
	badgeColor: string;
	set: CardSet;
}) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	return (
		<View
			surface="transparent"
			style={[styles.container, { borderColor: colors.border }]}
		>
			<View surface="transparent" style={styles.header}>
				<Text variant="default" style={styles.title}>
					{title}
				</Text>
				<View
					surface="transparent"
					style={[styles.badge, { backgroundColor: badgeColor + "1A" }]}
				>
					<Text style={[styles.badgeText, { color: badgeColor }]}>{badge}</Text>
				</View>
			</View>
			<View surface="transparent" style={styles.row}>
				<CardImage label={t("verification.pending.front")} uri={set.front} />
				<CardImage label={t("verification.pending.back")} uri={set.back} />
			</View>
		</View>
	);
}

function CardImage({ label, uri }: { label: string; uri: string | null }) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const [broken, setBroken] = useState(false);

	return (
		<View surface="transparent" style={styles.cardWrap}>
			<View
				surface="transparent"
				style={[
					styles.card,
					{ backgroundColor: colors.surface, borderColor: colors.border },
				]}
			>
				{uri && !broken ? (
					<Image
						source={{ uri }}
						style={StyleSheet.absoluteFill}
						resizeMode="cover"
						onError={() => setBroken(true)}
					/>
				) : (
					<View surface="transparent" style={styles.placeholder}>
						<Feather name="image" size={20} color={colors.textMuted} />
						<Text variant="muted" style={styles.placeholderText}>
							{t("verification.pending.imageUnavailable")}
						</Text>
					</View>
				)}
			</View>
			<Text variant="muted" style={styles.label}>
				{label}
			</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		alignSelf: "stretch",
		borderWidth: 1,
		borderRadius: 16,
		padding: 14,
		gap: 12,
	},
	title: { fontSize: 14, fontWeight: "700", flexShrink: 1 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
	},
	badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
	badgeText: { fontSize: 11, fontWeight: "700" },
	message: { fontSize: 13 },
	loading: { height: 90, alignItems: "center", justifyContent: "center" },
	row: { flexDirection: "row", gap: 10 },
	cardWrap: { flex: 1, gap: 6 },
	card: {
		width: "100%",
		// A CCCD's proportions, so the photo is not cropped into another shape.
		aspectRatio: 85 / 54,
		borderRadius: 10,
		borderWidth: 1,
		overflow: "hidden",
	},
	placeholder: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 4,
	},
	placeholderText: { fontSize: 11 },
	label: { fontSize: 12, textAlign: "center" },
});
