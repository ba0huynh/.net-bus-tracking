import { Check, MapPin } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import { isValidPlaceName } from "@/services/Place";
import { FilterButton } from "@/views/home-worker/components/Filters/FilterButton";

type PlaceOption = { id?: string; name?: string | null; address?: string | null };

interface PlaceFilterProps {
	places: PlaceOption[];
	selectedKeys: string[];
	onChange: (keys: string[]) => void;
}

export const placeKeyOf = (place: PlaceOption, index: number) =>
	place.id || place.name || place.address || String(index);

const placeLabel = (place: PlaceOption) =>
	(isValidPlaceName(place.name) ? place.name : place.address) ?? "";

/** Filter button that opens a multi-select list of the job's places. */
const PlaceFilter = ({ places, selectedKeys, onChange }: PlaceFilterProps) => {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const [isOpen, setIsOpen] = useState(false);

	const count = selectedKeys.length;
	const label =
		count > 0
			? `${t("view:jobShiftListEmployer.filter.place")} (${count})`
			: t("view:jobShiftListEmployer.filter.place");

	const toggle = (key: string) =>
		onChange(
			selectedKeys.includes(key)
				? selectedKeys.filter((k) => k !== key)
				: [...selectedKeys, key],
		);

	const renderRow = (
		key: string,
		title: string,
		subtitle: string | null,
		selected: boolean,
		onPress: () => void,
		showPin = true,
	) => (
		<TouchableOpacity
			key={key}
			onPress={onPress}
			activeOpacity={0.7}
			style={[
				styles.row,
				{
					borderColor: selected ? colors.primary : colors.border,
					backgroundColor: selected ? colors.primaryMuted : colors.surface,
				},
			]}
		>
			{showPin && (
				<MapPin
					size={18}
					color={selected ? colors.primary : colors.textMuted}
				/>
			)}
			<View surface="transparent" style={styles.rowText}>
				<Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
					{title}
				</Text>
				{subtitle ? (
					<Text variant="muted" style={styles.rowSub} numberOfLines={1}>
						{subtitle}
					</Text>
				) : null}
			</View>
			<View
				surface="transparent"
				style={[
					styles.checkbox,
					{
						borderColor: selected ? colors.primary : colors.border,
						backgroundColor: selected ? colors.primary : "transparent",
					},
				]}
			>
				{selected && <Check size={14} color={colors.background} />}
			</View>
		</TouchableOpacity>
	);

	return (
		<>
			<FilterButton
				label={label}
				icon={MapPin}
				isOpen={isOpen}
				isFilterActive={count > 0}
				onToggle={() => setIsOpen(true)}
			/>
			<ModalUI visible={isOpen} onVisibleChange={setIsOpen}>
				<View surface="transparent" style={styles.content}>
					<Text style={[styles.title, { color: colors.text }]}>
						{t("view:jobShiftListEmployer.filter.place")}
					</Text>
					<ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
						{renderRow(
							"__all",
							t("view:jobShiftListEmployer.filter.allPlaces"),
							null,
							count === 0,
							() => onChange([]),
							false,
						)}
						{places.map((place, index) => {
							const key = placeKeyOf(place, index);
							const title = placeLabel(place);
							const subtitle =
								isValidPlaceName(place.name) && place.address ? place.address : null;
							return renderRow(key, title, subtitle, selectedKeys.includes(key), () =>
								toggle(key),
							);
						})}
					</ScrollView>
					<TouchableOpacity
						onPress={() => setIsOpen(false)}
						activeOpacity={0.8}
						style={[styles.doneBtn, { backgroundColor: colors.primary }]}
					>
						<Text style={[styles.doneText, { color: colors.background }]}>
							{t("common:done")}
						</Text>
					</TouchableOpacity>
				</View>
			</ModalUI>
		</>
	);
};

const styles = StyleSheet.create({
	content: { padding: 20, gap: 14 },
	title: { fontSize: 18, fontWeight: "700" },
	list: { maxHeight: 360 },
	listContent: { gap: 8 },
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		padding: 14,
		borderRadius: 12,
		borderWidth: 1.5,
	},
	rowText: { flex: 1, gap: 2 },
	rowTitle: { fontSize: 15, fontWeight: "600" },
	rowSub: { fontSize: 12 },
	checkbox: {
		width: 22,
		height: 22,
		borderRadius: 6,
		borderWidth: 2,
		alignItems: "center",
		justifyContent: "center",
	},
	doneBtn: {
		paddingVertical: 14,
		borderRadius: 12,
		alignItems: "center",
	},
	doneText: { fontSize: 15, fontWeight: "700" },
});

export default PlaceFilter;
