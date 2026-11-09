import { StyleSheet } from "react-native";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "./ui/text";
import View from "./ui/view";

const FormField = ({
	label,
	errorMessage,
	required = false,
	children,
}: {
	label: string;
	errorMessage?: string;
	/** Marks the field with an asterisk so users know it must be filled in. */
	required?: boolean;
	children: React.ReactNode;
}) => {
	const { colors } = useTheme();
	return (
		<View surface="transparent" style={fieldStyles.container}>
			<Text style={[fieldStyles.label, { color: colors.textMuted }]}>
				{label}
				{required && (
					<Text style={[fieldStyles.required, { color: colors.danger }]}>
						{" *"}
					</Text>
				)}
			</Text>
			{children}
			{/* `!!`, not a bare `&&`: an empty-string error would render `""` as a
          text node inside a View, which React Native Web rejects. */}
			{!!errorMessage && (
				<View surface="transparent" style={fieldStyles.errorRow}>
					<Text style={[fieldStyles.errorIcon, { color: colors.danger }]}>
						⚠
					</Text>
					<Text style={[fieldStyles.errorText, { color: colors.danger }]}>
						{errorMessage}
					</Text>
				</View>
			)}
		</View>
	);
};
export default FormField;

const fieldStyles = StyleSheet.create({
	container: { gap: 6 },
	label: {
		fontSize: 13,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.5,
	},
	required: { fontWeight: "700" },
	errorRow: { flexDirection: "row", alignItems: "center", gap: 4 },
	errorIcon: { fontSize: 14 },
	errorText: { fontSize: 13 },
});
