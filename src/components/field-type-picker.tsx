import { FileText, Film, ImageIcon, Type } from "lucide-react-native";
import { Pressable, StyleSheet } from "react-native";
import {
	type JobFieldType,
	JobFieldTypes,
} from "@/common/types/job-field.type";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

const OPTIONS = [
	{ type: JobFieldTypes.Text, icon: Type, labelKey: "text" },
	{ type: JobFieldTypes.Image, icon: ImageIcon, labelKey: "image" },
	{ type: JobFieldTypes.Video, icon: Film, labelKey: "video" },
	{ type: JobFieldTypes.Pdf, icon: FileText, labelKey: "pdf" },
] as const;

/**
 * What the employer is asking for: a typed answer, a photo, a clip, or a PDF.
 *
 * Pills rather than a dropdown — there are only a few, and a picker
 * that has to be opened hides the fact that the choice exists at all.
 */
export default function FieldTypePicker({
	value,
	onChange,
	disabled,
}: {
	value: JobFieldType;
	onChange: (type: JobFieldType) => void;
	disabled?: boolean;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("comp:fieldType.");

	return (
		<View surface="transparent" style={styles.row}>
			{OPTIONS.map((option) => {
				const isActive = value === option.type;
				const Icon = option.icon;
				return (
					<Pressable
						key={option.type}
						onPress={() => onChange(option.type)}
						disabled={disabled}
						style={[
							styles.pill,
							{
								borderColor: isActive ? colors.primary : colors.border,
								backgroundColor: isActive
									? colors.primaryMuted
									: colors.background,
							},
							disabled && styles.disabled,
						]}
					>
						<Icon
							size={13}
							color={isActive ? colors.primary : colors.textMuted}
						/>
						<Text
							style={[
								styles.label,
								{ color: isActive ? colors.primary : colors.textMuted },
							]}
						>
							{t(option.labelKey)}
						</Text>
					</Pressable>
				);
			})}
		</View>
	);
}

const styles = StyleSheet.create({
	row: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
	pill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 10,
		paddingVertical: 5,
		borderRadius: 999,
		borderWidth: 1,
	},
	label: { fontSize: 12, fontWeight: "600" },
	disabled: { opacity: 0.5 },
});
