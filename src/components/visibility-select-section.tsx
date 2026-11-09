import { FileText } from "lucide-react-native";
import { StyleSheet } from "react-native";
import {
	type VisibilityType,
	VisibilityTypes,
} from "@/common/types/entity.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import Section from "./section";
import { Button } from "./ui/button";
import Text from "./ui/text";
import View from "./ui/view";

export default function VisibilitySelectSection({
	selectedVisibility,
	onSelect,
}: {
	selectedVisibility?: VisibilityType;
	onSelect: (visibility: VisibilityType) => void;
}) {
	const visibilities = Object.values(VisibilityTypes);
	const { colors } = useTheme();
	const { t } = useTranslate("comp:visibilitySelectSection.");
	return (
		<Section title={t("title")} Icon={FileText}>
			<View
				surface="background"
				style={[styles.card, { borderColor: colors.border }]}
			>
				<Text style={[styles.sectionLabel, { color: colors.text }]}>
					{t("label")}
				</Text>
				<View surface="transparent" style={styles.visibilityGrid}>
					{visibilities.map((visibility) => (
						<Button
							variant={
								selectedVisibility === visibility ? "default" : "outline"
							}
							key={visibility}
							style={styles.visibilityItem}
							onPress={() => onSelect(visibility)}
						>
							{t(visibility)}
						</Button>
					))}
				</View>
			</View>
		</Section>
	);
}

const styles = StyleSheet.create({
	card: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 16,
		gap: 12,
	},
	sectionLabel: {
		fontSize: 13,
		fontWeight: "700",
		textTransform: "uppercase",
		letterSpacing: 0.5,
	},
	visibilityGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 10,
	},
	visibilityItem: {
		flex: 1,
		minWidth: "45%",
	},
});
