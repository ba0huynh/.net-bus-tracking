import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	FlatList,
	StyleSheet,
	TextInput,
	TouchableOpacity,
} from "react-native";
import type { CategoryType } from "@/entities/category.entity";
import { useCategoryStore } from "@/features/category/category.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import useCategory from "@/hooks/useCategory";
import BottomSheet from "../bottom-sheet";
import Text from "../ui/text"; // Your custom Text
import View from "../ui/view"; // Your custom View

interface CategorySelectModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	onSave: (val: CategoryType[]) => void;
	value: string[];
}

const CategorySelectModal = ({
	visible,
	onVisibleChange,
	onSave,
	value,
}: CategorySelectModalProps) => {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();

	const categories = useCategoryStore((state) => state.categories);

	const [selected, setSelected] = useState<Set<string>>(new Set(value));
	const [search, setSearch] = useState("");

	useEffect(() => {
		if (visible) setSelected(new Set(value));
	}, [value, visible]);
	const { getCategoryName } = useCategory();

	const filtered = categories.filter((c) =>
		getCategoryName(c.name).toLowerCase().includes(search.toLowerCase()),
	);

	function toggle(id: string) {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	function handleSave() {
		const result = categories.filter((c) => selected.has(c.id));
		onSave(result);
		onVisibleChange(false);
	}

	function handleClear() {
		setSelected(new Set());
		onSave([]);
		onVisibleChange(false);
	}

	return (
		<BottomSheet visible={visible} onDismiss={() => onVisibleChange(false)}>
			<View surface="background" style={styles.container}>
				{/* Search Input - Using Theme Colors */}
				<TextInput
					style={[
						styles.searchInput,
						{
							color: colors.text,
							borderColor: colors.border,
							backgroundColor: isDark ? colors.surface : "#ffffff",
						},
					]}
					placeholder={t("screens.categorySelect.searchPlaceholder")}
					value={search}
					onChangeText={setSearch}
					placeholderTextColor={colors.textMuted}
				/>

				{/* Selected badges */}
				{selected.size > 0 && (
					<View surface="transparent" style={styles.badgeRow}>
						{categories
							.filter((c) => selected.has(c.id))
							.map((c) => (
								<TouchableOpacity
									key={c.id}
									style={[
										styles.badge,
										{ backgroundColor: colors.primarySubtle },
									]}
									onPress={() => toggle(c.id)}
								>
									<Text style={[styles.badgeText, { color: colors.primary }]}>
										{getCategoryName(c.name)}
									</Text>
									<Text style={{ color: colors.primary }}>×</Text>
								</TouchableOpacity>
							))}
					</View>
				)}

				{/* List Wrapper */}
				<View
					surface="transparent"
					style={[styles.listWrapper, { borderColor: colors.border }]}
				>
					{
						<FlatList
							data={filtered}
							keyExtractor={(c) => c.id}
							renderItem={({ item: c }) => {
								const isSelected = selected.has(c.id);
								return (
									<TouchableOpacity
										style={[
											styles.row,
											{
												backgroundColor: isSelected
													? colors.primarySubtle
													: "transparent",
											},
										]}
										onPress={() => toggle(c.id)}
									>
										<Text style={styles.rowText}>
											{getCategoryName(c.name)}
										</Text>
										{isSelected && (
											<Text
												style={{ color: colors.primary, fontWeight: "700" }}
											>
												✓
											</Text>
										)}
									</TouchableOpacity>
								);
							}}
							ItemSeparatorComponent={() => (
								<View
									surface="transparent"
									style={[styles.separator, { backgroundColor: colors.border }]}
								/>
							)}
						/>
					}
				</View>

				{/* Action Buttons */}
				<View surface="transparent" style={styles.buttonContainer}>
					{value.length > 0 && (
						<TouchableOpacity
							style={[styles.clearButton, { borderColor: colors.danger }]}
							onPress={handleClear}
						>
							<Text style={{ color: colors.danger, fontWeight: "600" }}>
								{t("screens.categorySelect.clear")}
							</Text>
						</TouchableOpacity>
					)}

					<TouchableOpacity
						style={[styles.saveButton, { backgroundColor: colors.primary }]}
						onPress={handleSave}
					>
						<Text style={styles.saveButtonText}>
							{t("screens.categorySelect.save")}
							{selected.size > 0 ? ` (${selected.size})` : ""}
						</Text>
					</TouchableOpacity>
				</View>
			</View>
		</BottomSheet>
	);
};

export default CategorySelectModal;

const styles = StyleSheet.create({
	container: {
		width: "100%",
		padding: 20,
		borderRadius: 16,
	},
	searchInput: {
		borderWidth: 1,
		borderRadius: 10,
		paddingHorizontal: 12,
		paddingVertical: 10,
		fontSize: 14,
		marginBottom: 10,
	},
	badgeRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 6,
		marginBottom: 10,
	},
	badge: {
		flexDirection: "row",
		alignItems: "center",
		borderRadius: 20,
		paddingHorizontal: 10,
		paddingVertical: 4,
		gap: 4,
	},
	badgeText: {
		fontSize: 12,
		fontWeight: "600",
	},
	listWrapper: {
		maxHeight: 280,
		borderWidth: 1,
		borderRadius: 12,
		overflow: "hidden",
		marginBottom: 16,
	},
	loader: {
		marginVertical: 40,
	},
	empty: {
		textAlign: "center",
		paddingVertical: 40,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingVertical: 14,
	},
	rowText: {
		fontSize: 15,
	},
	separator: {
		height: 1,
	},
	buttonContainer: {
		flexDirection: "row",
		gap: 12,
	},
	clearButton: {
		flex: 1,
		paddingVertical: 12,
		alignItems: "center",
		borderRadius: 10,
		borderWidth: 1,
	},
	saveButton: {
		flex: 2, // Save button usually more prominent
		paddingVertical: 12,
		alignItems: "center",
		borderRadius: 10,
	},
	saveButtonText: {
		fontSize: 14,
		color: "#fff",
		fontWeight: "700",
	},
});
