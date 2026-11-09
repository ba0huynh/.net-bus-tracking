import { useState } from "react";
import { Platform, StyleSheet, TextInput } from "react-native";
import { FONT } from "@/common/styles/font";
import StarRating from "@/components/star-rating";
import { Button } from "@/components/ui/button";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { RATING_MIN } from "@/features/review/review.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/**
 * Leaving and editing are the same call — the server keeps one review per
 * (reviewer, reviewee) pair — so this sheet opens seeded with whatever the
 * reviewer said last time, if anything.
 *
 * Mount it only while it is open: the fields seed from the props once, which is
 * what keeps a refreshed review from being overwritten mid-edit.
 */
export default function ReviewModal({
	visible,
	subjectName,
	initialRating,
	initialComment,
	isSubmitting,
	onSubmit,
	onClose,
}: {
	visible: boolean;
	/** Who is being reviewed — a worker or an employer. */
	subjectName: string;
	initialRating: number | null;
	initialComment: string | null;
	isSubmitting: boolean;
	onSubmit: (review: { rating: number; comment: string }) => void;
	onClose: () => void;
}) {
	const { t } = useTranslate("comp:reviewModal.");
	const { colors, isDark } = useTheme();
	const [rating, setRating] = useState(initialRating ?? 0);
	const [comment, setComment] = useState(initialComment ?? "");

	const isEditing = initialRating !== null;
	// Below the minimum the server rejects the body with a 500, so the button
	// stays disabled until a star is picked.
	const canSubmit = rating >= RATING_MIN && !isSubmitting;
	const submit = () => {
		if (canSubmit) onSubmit({ rating, comment });
	};

	return (
		<ModalUI visible={visible} onVisibleChange={(v) => !v && onClose()}>
			<View surface="transparent" style={styles.sheet}>
				<View style={[styles.handle, { backgroundColor: colors.border }]} />

				<Text variant="subheading" style={styles.title}>
					{t(isEditing ? "editTitle" : "title", { name: subjectName })}
				</Text>

				<View surface="transparent" style={styles.stars}>
					<StarRating
						rating={rating}
						size={32}
						interactive
						onSelect={setRating}
					/>
				</View>

				<TextInput
					style={[
						styles.comment,
						{ fontFamily: FONT.regular },
						{
							borderColor: colors.border,
							color: colors.text,
							backgroundColor: isDark ? colors.surface : "#ffffff",
						},
					]}
					placeholder={t("commentPlaceholder")}
					placeholderTextColor={colors.textMuted}
					value={comment}
					onChangeText={setComment}
					multiline
					numberOfLines={3}
					textAlignVertical="top"
					// Enter submits. Phones: the return key becomes "send".
					// Web: Shift/Ctrl+Enter still adds a line, as in chat.
					returnKeyType="send"
					submitBehavior="submit"
					onSubmitEditing={Platform.OS === "web" ? undefined : submit}
					onKeyPress={
						Platform.OS === "web"
							? (e) => {
									const native = (e as any).nativeEvent;
									if (native.key !== "Enter" || native.isComposing) return;
									if (native.shiftKey || native.ctrlKey || native.metaKey)
										return;
									(e as any).preventDefault();
									submit();
								}
							: undefined
					}
				/>

				<View surface="transparent" style={styles.actions}>
					<Button
						onPress={onClose}
						variant="outline"
						style={styles.actionBtn}
						disabled={isSubmitting}
						label={t("common:cancel")}
					/>
					<Button
						onPress={submit}
						style={styles.actionBtn}
						loading={isSubmitting}
						disabled={!canSubmit}
						label={t("submit")}
					/>
				</View>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 12, gap: 16 },
	handle: {
		width: 40,
		height: 4,
		borderRadius: 2,
		alignSelf: "center",
		marginBottom: 4,
	},
	title: { fontSize: 17, textAlign: "center" },
	stars: { alignItems: "center" },
	comment: {
		minHeight: 90,
		borderWidth: 1,
		borderRadius: 12,
		padding: 12,
		fontSize: 14,
	},
	actions: { flexDirection: "row", gap: 12 },
	actionBtn: { flex: 1 },
});
