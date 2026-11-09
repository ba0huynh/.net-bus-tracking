import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import {
	type RecurrenceAction,
	RecurrenceActions,
} from "@/common/types/action.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { Button } from "./ui/button";
import ModalUI from "./ui/modal";
import { RadioGroup, RadioGroupItem } from "./ui/RadioGroup";
import Text from "./ui/text";
import View from "./ui/view";

/** What the caller is about to do to the recurring series. Drives copy + colors. */
export type RecurrenceActionKind = "delete" | "update";

const ALL_OPTIONS: RecurrenceAction[] = [
	RecurrenceActions.Single,
	RecurrenceActions.Future,
	RecurrenceActions.All,
];

interface RecurrenceActionModalProps {
	onClose: () => void;
	onAction: (action: RecurrenceAction) => void;
	/** "delete" turns the confirm button destructive. Defaults to "delete". */
	kind?: RecurrenceActionKind;
	/** Restrict the offered scopes, e.g. [single, all]. Defaults to all three. */
	options?: RecurrenceAction[];
	/** Scope selected when the modal opens. Defaults to "single". */
	defaultAction?: RecurrenceAction;
	/** Controlled visibility. Omit when the caller conditionally renders the modal. */
	visible?: boolean;
	isLoading?: boolean;
	/** Copy overrides — each falls back to the translation for `kind`. */
	title?: string;
	description?: string;
	confirmLabel?: string;
	cancelLabel?: string;
}

export default function RecurrenceActionModal({
	onClose,
	onAction,
	kind = "delete",
	options = ALL_OPTIONS,
	defaultAction = RecurrenceActions.Single,
	visible = true,
	isLoading = false,
	title,
	description,
	confirmLabel,
	cancelLabel,
}: RecurrenceActionModalProps) {
	const { t } = useTranslate("comp:recurrenceActionModal.");
	const { colors } = useTheme();
	const [selected, setSelected] = useState<RecurrenceAction>(defaultAction);

	return (
		<ModalUI visible={visible} onVisibleChange={onClose} mode="popup">
			<View surface="transparent" style={styles.header}>
				<Text style={styles.title}>{title ?? t(`${kind}.title`)}</Text>
				<Text variant="muted" style={styles.description}>
					{description ?? t(`${kind}.description`)}
				</Text>
			</View>

			<RadioGroup
				value={selected}
				onValueChange={(value) => setSelected(value as RecurrenceAction)}
				style={styles.options}
			>
				{options.map((option) => {
					const isSelected = selected === option;
					return (
						<Pressable
							key={option}
							onPress={() => setSelected(option)}
							disabled={isLoading}
							style={({ pressed }) => [
								styles.option,
								{ borderColor: colors.border },
								isSelected && {
									borderColor: colors.primary,
									backgroundColor: colors.primarySubtle,
								},
								pressed && !isSelected && { backgroundColor: colors.surface },
							]}
						>
							{/* The row owns the press, the radio is only a visual */}
							<View
								surface="transparent"
								style={[styles.radio, { pointerEvents: "none" }]}
							>
								<RadioGroupItem value={option} />
							</View>
							<View surface="transparent" style={styles.optionText}>
								<Text style={styles.optionLabel}>{t(`option.${option}`)}</Text>
								<Text variant="caption" style={styles.optionDescription}>
									{t(`${kind}.option.${option}`)}
								</Text>
							</View>
						</Pressable>
					);
				})}
			</RadioGroup>

			<View surface="transparent" style={styles.footer}>
				<Button
					variant="outline"
					style={styles.footerBtn}
					disabled={isLoading}
					onPress={onClose}
					label={cancelLabel ?? t("cancel")}
				/>
				<Button
					variant={kind === "delete" ? "destructive" : "default"}
					style={styles.footerBtn}
					loading={isLoading}
					onPress={() => onAction(selected)}
					label={confirmLabel ?? t(`${kind}.confirm`)}
				/>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	header: { gap: 6, marginBottom: 16 },
	title: { fontSize: 17, fontWeight: "600" },
	description: { fontSize: 13, lineHeight: 18 },

	options: { gap: 10 },
	option: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 12,
		borderWidth: 1,
		borderRadius: 10,
		padding: 12,
	},
	radio: { marginTop: 2 },
	optionText: { flex: 1, gap: 3 },
	optionLabel: { fontSize: 14, fontWeight: "500" },
	optionDescription: { lineHeight: 17 },

	footer: { flexDirection: "row", gap: 10, marginTop: 20 },
	footerBtn: { flex: 1, height: 44 },
});
