import { ChartBarIcon, Plus, X } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import type { CategoryType } from "@/entities/category.entity";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import useCategory from "@/hooks/useCategory";
import CategorySelectModal from "./modals/category-select-modal";
import Section from "./section";
import Text from "./ui/text";
import View from "./ui/view";

export default function CategorySelectSection({
	selectedCategories,
	onSelect,
}: {
	selectedCategories: CategoryType[];
	onSelect: (categories: CategoryType[]) => void;
}) {
	const [showModal, setShowModal] = useState(false);
	const { getCategoryName } = useCategory();
	const { colors } = useTheme();
	const { t } = useTranslate("comp:categorySelectSection.");
	const handleRemoveCategory = (id: string) => {
		onSelect(selectedCategories.filter((cat) => cat.id !== id));
	};
	const isEmpty = selectedCategories.length === 0;

	return (
		<Section title={t("title")} Icon={ChartBarIcon}>
			<View
				surface="background"
				style={[styles.card, { borderColor: colors.border }]}
			>
				<View surface="transparent" style={styles.cardRow}>
					<View surface="transparent" style={styles.cardTextGroup}>
						<Text variant="muted" style={styles.cardDesc}>
							{t("label")}
						</Text>
					</View>
					<TouchableOpacity
						onPress={() => setShowModal(true)}
						style={[
							styles.editCategoriesBtn,
							{
								borderColor: colors.border,
								backgroundColor: colors.background,
							},
						]}
						activeOpacity={0.7}
					>
						<Plus size={14} color={colors.text} />
						<Text
							style={[styles.editCategoriesBtnLabel, { color: colors.text }]}
						>
							{t("common:select")}
						</Text>
					</TouchableOpacity>
				</View>

				{!isEmpty && (
					<View surface="transparent" style={styles.categoryChips}>
						{selectedCategories.map((c) => (
							<View
								key={c.id}
								surface="transparent"
								style={[
									styles.chip,
									{
										backgroundColor: colors.primarySubtle,
										borderColor: colors.primary + "30",
									},
								]}
							>
								<Text style={[styles.chipLabel, { color: colors.primary }]}>
									{getCategoryName(c.name)}
								</Text>
								<TouchableOpacity onPress={() => handleRemoveCategory(c.id)}>
									<X size={12} color={colors.primary} />
								</TouchableOpacity>
							</View>
						))}
					</View>
				)}
				{/* <Text variant="muted" style={styles.noCategoriesText}>
            No categories selected
          </Text> */}
				<CategorySelectModal
					visible={showModal}
					onVisibleChange={setShowModal}
					onSave={onSelect}
					value={selectedCategories.map((item) => item.id)}
				/>
			</View>
		</Section>
	);
}

const styles = StyleSheet.create({
	card: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 16,
		gap: 10,
	},
	cardRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
	},
	cardTextGroup: { flex: 1, gap: 2 },
	cardTitle: { fontSize: 15, fontWeight: "700" },
	cardDesc: { fontSize: 12, lineHeight: 18 },
	editCategoriesBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		borderWidth: 1,
		borderRadius: 8,
		paddingHorizontal: 12,
		paddingVertical: 8,
	},
	editCategoriesBtnLabel: { fontSize: 13, fontWeight: "600" },
	categoryChips: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
		marginTop: 8,
	},
	chip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 20,
		borderWidth: 1,
	},
	chipLabel: { fontSize: 12, fontWeight: "700" },
	noCategoriesText: { fontSize: 13, fontStyle: "italic", marginTop: 4 },
});
