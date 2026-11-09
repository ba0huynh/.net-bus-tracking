import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { MessageSquareQuote, Star } from "lucide-react-native";
import { RefreshControl, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DesktopBackBar from "@/components/desktop-back-bar";
import MascotLoading from "@/components/mascot/mascot-loading";
import { ConfirmModal } from "@/components/modals/Confirm";
import ReviewModal from "@/components/review-modal";
import StarRating from "@/components/star-rating";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { ReviewType } from "@/features/review/review.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useReviewListView from "./review-list-view.hook";
export default function ReviewListView() {
	const {
		type,
		setType,
		Types,
		reviews,
		average,
		count,
		subjectName,
		isLoading,
		isRefreshing,
		handleRefresh,
		canReview,
		myReview,
		isReviewOpen,
		openReview,
		closeReview,
		isSubmittingReview,
		handleSubmitReview,
		showVerifyConfirm,
		closeVerifyConfirm,
	} = useReviewListView();
	const { t } = useTranslate("view:reviewList.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();

	const isAbout = type === Types.Reviewers;

	const header = (
		<View surface="transparent" style={styles.header}>
			<Text variant="heading" style={styles.title}>
				{subjectName
					? t(isAbout ? "titleAbout" : "titleWritten", { name: subjectName })
					: t("title")}
			</Text>

			{/* Neither count nor average comes from the endpoint; both are of
                this tab's list, so they move with it. */}
			<View surface="transparent" style={styles.summary}>
				{count > 0 ? (
					<>
						<StarRating rating={Math.round(average ?? 0)} size={14} />
						<Text style={styles.average}>{average?.toFixed(1)}</Text>
						<Text variant="caption">{t("count", { count })}</Text>
					</>
				) : (
					<Text variant="caption">{t("noReviews")}</Text>
				)}
			</View>

			{/* The page replaces the profile's review sheet, so writing one
                happens here — and only on the tab that is about this user. */}
			{canReview && isAbout && (
				<Button
					onPress={openReview}
					variant="outline"
					size="sm"
					style={styles.reviewBtn}
					label={t(myReview ? "edit" : "leave")}
				/>
			)}

			<View
				surface="transparent"
				style={[styles.tabs, { backgroundColor: colors.surface }]}
			>
				<Button
					onPress={() => setType(Types.Reviewers)}
					variant="ghost"
					size="sm"
					style={[styles.tab, isAbout && { backgroundColor: colors.primary }]}
					label={t("tabAbout")}
					textStyle={[
						styles.tabLabel,
						{ color: isAbout ? colors.background : colors.textMuted },
					]}
				/>
				<Button
					onPress={() => setType(Types.Reviewees)}
					variant="ghost"
					size="sm"
					style={[styles.tab, !isAbout && { backgroundColor: colors.primary }]}
					label={t("tabWritten")}
					textStyle={[
						styles.tabLabel,
						{ color: !isAbout ? colors.background : colors.textMuted },
					]}
				/>
			</View>
		</View>
	);

	return (
		<View style={styles.container}>
			<DesktopBackBar />
			<FlashList
				data={reviews}
				// No id on a review: the (reviewer, reviewee) pair is its identity.
				keyExtractor={(review) => `${review.reviewer.id}-${review.reviewee.id}`}
				ListHeaderComponent={header}
				contentContainerStyle={{
					...styles.list,
					paddingTop: 16 + (isIOS ? 0 : insets.top),
					paddingBottom: insets.bottom + 16,
				}}
				ItemSeparatorComponent={Separator}
				// Keeps the pull gesture reachable when the list is short or empty
				alwaysBounceVertical
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
						colors={[colors.primary]}
					/>
				}
				ListEmptyComponent={
					isLoading ? <MascotLoading /> : <EmptyState isAbout={isAbout} />
				}
				renderItem={({ item }) => (
					// On the "about them" tab the other party is the reviewer; on
					// "written by them" it is whoever was reviewed.
					<ReviewCard review={item} showReviewer={isAbout} />
				)}
			/>

			{/* Mounted only while open, so the fields seed from the review the
                list currently holds rather than a stale first render */}
			{isReviewOpen && (
				<ReviewModal
					visible
					subjectName={subjectName ?? ""}
					initialRating={myReview?.rating ?? null}
					initialComment={myReview?.comment ?? null}
					isSubmitting={isSubmittingReview}
					onSubmit={handleSubmitReview}
					onClose={closeReview}
				/>
			)}

			{/* Reviewing needs an identity-verified account */}
			<ConfirmModal
				visible={showVerifyConfirm}
				title={t("translation:screens.userProfile.verifyIdTitle")}
				description={t("translation:screens.userProfile.verifyIdDescription")}
				confirmLabel={t("translation:screens.userProfile.verifyIdConfirm")}
				cancelLabel={t("translation:common.cancel")}
				onConfirm={() => {
					closeVerifyConfirm();
					router.push("/verification");
				}}
				onCancel={closeVerifyConfirm}
			/>
		</View>
	);
}

function ReviewCard({
	review,
	showReviewer,
}: {
	review: ReviewType;
	showReviewer: boolean;
}) {
	const { colors } = useTheme();
	const person = showReviewer ? review.reviewer : review.reviewee;

	return (
		<View
			surface="surface"
			style={[styles.card, { borderColor: colors.border }]}
		>
			<View surface="transparent" style={styles.cardHead}>
				<Image source={person.image} style={styles.avatar} />
				<Text style={styles.name} numberOfLines={1}>
					{person.name}
				</Text>
				<StarRating rating={review.rating} size={13} />
			</View>
			{/* A rating without words is normal, so the body is optional */}
			{!!review.comment && (
				<Text variant="muted" style={styles.comment}>
					{review.comment}
				</Text>
			)}
		</View>
	);
}

function EmptyState({ isAbout }: { isAbout: boolean }) {
	const { t } = useTranslate("view:reviewList.");
	const { colors } = useTheme();
	return (
		<View surface="transparent" style={styles.empty}>
			<View
				surface="transparent"
				style={[styles.emptyIcon, { backgroundColor: colors.primary + "18" }]}
			>
				{isAbout ? (
					<Star size={28} color={colors.primary} />
				) : (
					<MessageSquareQuote size={28} color={colors.primary} />
				)}
			</View>
			<Text variant="muted" style={styles.emptyText}>
				{t(isAbout ? "emptyAbout" : "emptyWritten")}
			</Text>
		</View>
	);
}

function Separator() {
	return <View surface="transparent" style={{ height: 12 }} />;
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	list: { paddingHorizontal: 16 },

	header: { gap: 12, paddingBottom: 16 },
	title: { fontSize: 22 },
	summary: { flexDirection: "row", alignItems: "center", gap: 8 },
	average: { fontSize: 14, fontWeight: "700" },

	reviewBtn: { alignSelf: "flex-start" },
	tabs: {
		flexDirection: "row",
		borderRadius: 10,
		padding: 4,
		gap: 4,
	},
	tab: { flex: 1, borderRadius: 8 },
	tabLabel: { fontSize: 14, fontWeight: "600" },

	card: {
		borderRadius: 12,
		borderWidth: StyleSheet.hairlineWidth,
		padding: 14,
		gap: 8,
	},
	cardHead: { flexDirection: "row", alignItems: "center", gap: 10 },
	avatar: { width: 36, height: 36, borderRadius: 18 },
	name: { flex: 1, fontSize: 15, fontWeight: "600" },
	comment: { fontSize: 14, lineHeight: 20 },

	loading: { marginTop: 32 },
	empty: { alignItems: "center", gap: 12, paddingVertical: 48 },
	emptyIcon: {
		width: 64,
		height: 64,
		borderRadius: 32,
		alignItems: "center",
		justifyContent: "center",
	},
	emptyText: { fontSize: 14, textAlign: "center" },
});
