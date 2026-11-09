import { Link, Trash } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Switch, TextInput } from "react-native";
import type { FormFields as FormFieldsOG } from "@/common/interfaces/Job";
import { FONT } from "@/common/styles/font";
import { shadow } from "@/common/styles/shadow";
import {
	type JobFieldType,
	JobFieldTypes,
} from "@/common/types/job-field.type";
import FieldTypePicker from "@/components/field-type-picker";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

type FormFields = Omit<FormFieldsOG, "jobId">;
export default function FieldCard({
	field,
	isActive,
	onPress,
	onChangeName,
	onChangeType,
	onToggleRequired,
	onDelete,
	onMoveUp,
	onMoveDown,
	onSelectWorkerField,
	isFirst,
	isLast,
	hasError,
	workerFieldName,
}: {
	field: FormFields;
	isActive: boolean;
	hasError: boolean;
	workerFieldName?: string;
	onPress: () => void;
	onChangeName: (text: string) => void;
	/** Omitted where a field's kind cannot be changed. */
	onChangeType?: (type: JobFieldType) => void;
	onToggleRequired: () => void;
	onDelete: () => void;
	onMoveUp: () => void;
	onMoveDown: () => void;
	/** Omitted to drop the link-to-worker-field action from the card. */
	onSelectWorkerField?: () => void;
	isFirst: boolean;
	isLast: boolean;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			style={[
				styles.card,
				{ backgroundColor: colors.background },
				isActive && { borderLeftColor: colors.primary, elevation: 3 },
				hasError && { borderLeftColor: colors.danger },
			]}
		>
			{isActive && (
				<View
					surface="transparent"
					style={[styles.cardAccent, { backgroundColor: colors.primary }]}
				/>
			)}

			<View surface="transparent" style={styles.cardBody}>
				<Text variant="muted" style={styles.cardLabel}>
					{t("screens.formEditor.question")}
				</Text>

				{isActive ? (
					<TextInput
						style={[
							styles.fieldInput,
							{ fontFamily: FONT.regular },
							{ color: colors.text, borderBottomColor: colors.primary },
						]}
						value={field.name}
						onChangeText={onChangeName}
						placeholder={t("screens.formEditor.questionPlaceholder")}
						placeholderTextColor={colors.textMuted}
						multiline
					/>
				) : (
					<Text
						style={[
							styles.fieldName,
							{ color: colors.text },
							!field.name && { color: colors.textMuted, fontStyle: "italic" },
							hasError && { color: colors.danger },
						]}
					>
						{field.name || t("screens.formEditor.untitledQuestion")}
					</Text>
				)}

				{hasError && (
					<Text style={[styles.errorText, { color: colors.danger }]}>
						{t("screens.formEditor.questionRequired")}
					</Text>
				)}

				{/* Only while the card is open: a closed card is a list row, and three
            pills on every one of them would bury the question itself. */}
				{isActive && onChangeType && (
					<View surface="transparent" style={styles.typeRow}>
						<FieldTypePicker
							value={field.type ?? JobFieldTypes.Text}
							onChange={onChangeType}
						/>
					</View>
				)}

				{/* Linked worker field badge */}
				{workerFieldName && (
					<View
						surface="transparent"
						style={[
							styles.linkedBadge,
							{ backgroundColor: colors.primary + "15" },
						]}
					>
						<Link size={11} color={colors.primary} />
						<Text style={[styles.linkedBadgeText, { color: colors.primary }]}>
							{workerFieldName}
						</Text>
					</View>
				)}

				{/* Order badge */}
				<View
					surface="transparent"
					style={[
						styles.orderBadge,
						{ backgroundColor: colors.primary + "15" },
					]}
				>
					<Text style={[styles.orderBadgeText, { color: colors.primary }]}>
						#{field.order}
					</Text>
				</View>
			</View>

			{/* Active toolbar */}
			{isActive && (
				<View
					surface="transparent"
					style={[
						styles.toolbar,
						{ borderTopColor: colors.border, backgroundColor: colors.surface },
					]}
				>
					<View surface="transparent" style={styles.toolbarLeft}>
						<Pressable
							onPress={onMoveUp}
							disabled={isFirst}
							style={[
								styles.iconBtn,
								{ backgroundColor: colors.border },
								isFirst && { opacity: 0.35 },
							]}
						>
							<Text
								style={[
									styles.iconBtnText,
									{ color: colors.text },
									isFirst && { color: colors.textMuted },
								]}
							>
								↑
							</Text>
						</Pressable>
						<Pressable
							onPress={onMoveDown}
							disabled={isLast}
							style={[
								styles.iconBtn,
								{ backgroundColor: colors.border },
								isLast && { opacity: 0.35 },
							]}
						>
							<Text
								style={[
									styles.iconBtnText,
									{ color: colors.text },
									isLast && { color: colors.textMuted },
								]}
							>
								↓
							</Text>
						</Pressable>
						{/* Absent while the job is still a draft: there is nothing to
                link a question to until the job exists. */}
						{onSelectWorkerField && (
							<Pressable
								onPress={onSelectWorkerField}
								style={[
									styles.iconBtn,
									{ backgroundColor: colors.primary + "15" },
								]}
							>
								<Link size={14} color={colors.primary} />
							</Pressable>
						)}
						<Pressable
							onPress={onDelete}
							style={[
								styles.iconBtn,
								{ backgroundColor: colors.danger + "15" },
							]}
						>
							<Trash size={14} color={colors.danger} />
						</Pressable>
					</View>
					<View surface="transparent" style={styles.toolbarRight}>
						<Text variant="default" style={styles.requiredLabel}>
							{t("screens.formEditor.required")}
						</Text>
						<Switch
							value={field.required}
							onValueChange={onToggleRequired}
							trackColor={{ false: colors.border, true: colors.primary + "60" }}
							thumbColor={field.required ? colors.primary : colors.background}
							ios_backgroundColor={colors.border}
						/>
					</View>
				</View>
			)}

			{/* Collapsed required badge */}
			{!isActive && field.required && (
				<View
					surface="transparent"
					style={[
						styles.requiredBadge,
						{ backgroundColor: colors.warning + "15" },
					]}
				>
					<Text style={[styles.requiredBadgeText, { color: colors.warning }]}>
						{t("screens.formEditor.required")}
					</Text>
				</View>
			)}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	typeRow: { marginTop: 10 },
	requiredBadge: {
		position: "absolute",
		bottom: 10,
		right: 12,
		borderRadius: 10,
		paddingHorizontal: 8,
		paddingVertical: 2,
	},
	toolbar: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingVertical: 10,
		borderTopWidth: 1,
	},
	toolbarLeft: {
		flexDirection: "row",
		gap: 4,
	},
	toolbarRight: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	card: {
		borderRadius: 8,
		overflow: "hidden",
		borderLeftWidth: 4,
		borderLeftColor: "transparent",
		elevation: 1,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.06,
			blur: 2,
		}),
		position: "relative",
	},
	cardAccent: {
		height: 3,
	},
	cardBody: {
		padding: 16,
	},
	errorText: {
		fontSize: 12,
		marginTop: 4,
	},
	cardLabel: {
		fontSize: 11,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.8,
		marginBottom: 8,
	},
	fieldInput: {
		fontSize: 16,
		padding: 0,
		borderBottomWidth: 2,
		paddingBottom: 4,
		minHeight: 32,
	},
	fieldName: {
		fontSize: 16,
		fontWeight: "500",
		paddingBottom: 2,
	},
	linkedBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		marginTop: 8,
		alignSelf: "flex-start",
		borderRadius: 6,
		paddingHorizontal: 8,
		paddingVertical: 3,
	},
	linkedBadgeText: {
		fontSize: 11,
		fontWeight: "600",
	},
	answerPreview: {
		marginTop: 16,
		gap: 4,
	},
	answerLine: {
		height: 1,
	},
	answerHint: {
		fontSize: 12,
	},
	orderBadge: {
		position: "absolute",
		top: 12,
		right: 12,
		borderRadius: 12,
		paddingHorizontal: 8,
		paddingVertical: 2,
	},
	orderBadgeText: {
		fontSize: 11,
		fontWeight: "700",
	},
	requiredBadgeText: {
		fontSize: 10,
		fontWeight: "600",
	},
	iconBtn: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
	},
	iconBtnText: {
		fontSize: 16,
	},
	requiredLabel: {
		fontSize: 13,
		fontWeight: "500",
	},
});
