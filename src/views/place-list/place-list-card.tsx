import { MapPin, Pencil, Trash2 } from "lucide-react-native";
import { StyleSheet, TouchableOpacity } from "react-native";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkBox";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { PlaceItemType } from "@/features/place/place.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

export default function PlaceListCard({
	item,
	onDelete,
	onEdit,
	isSelectMode = false,
	isSelected = false,
	onToggleSelect,
	onLongPress,
}: {
	item: PlaceItemType;
	onDelete: () => void;
	onEdit: () => void;
	isSelectMode?: boolean;
	isSelected?: boolean;
	onToggleSelect?: () => void;
	onLongPress?: () => void;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("screens.places.");
	// Name is optional on a place, so the address becomes the title when it is
	// missing rather than leaving an empty first line.
	const title = item.name || item.address;
	const subtitle = item.name ? item.address : null;

	return (
		<View
			surface="surface"
			style={[
				styles.card,
				{
					borderColor: isSelected ? colors.primary : colors.border,
					backgroundColor: isSelected ? `${colors.primary}12` : undefined,
				},
			]}
		>
			<TouchableOpacity
				style={styles.row}
				onPress={isSelectMode ? onToggleSelect : onEdit}
				onLongPress={isSelectMode ? undefined : onLongPress}
				activeOpacity={0.8}
			>
				{isSelectMode && (
					<View surface="transparent" style={styles.checkboxWrapper}>
						<Checkbox checked={isSelected} onCheckedChange={onToggleSelect} />
					</View>
				)}

				<View
					surface="transparent"
					style={[styles.icon, { backgroundColor: `${colors.primary}18` }]}
				>
					<MapPin size={18} color={colors.primary} />
				</View>

				<View surface="transparent" style={styles.content}>
					<Text style={styles.name} numberOfLines={1}>
						{title}
					</Text>
					{subtitle && (
						<Text variant="muted" style={styles.address} numberOfLines={2}>
							{subtitle}
						</Text>
					)}
				</View>

				{!isSelectMode && (
					<View surface="transparent" style={styles.actions}>
						<Button
							onPress={onEdit}
							variant="ghost"
							size="icon"
							accessibilityLabel={t("editPlace")}
							style={styles.actionBtn}
							icon={<Pencil size={16} color={colors.textMuted} />}
						/>
						<Button
							onPress={onDelete}
							variant="ghost"
							size="icon"
							accessibilityLabel={t("translation:common.delete")}
							style={styles.actionBtn}
							icon={<Trash2 size={16} color={colors.danger} />}
						/>
					</View>
				)}
			</TouchableOpacity>
		</View>
	);
}

const styles = StyleSheet.create({
	card: {
		borderRadius: 14,
		overflow: "hidden",
		borderWidth: StyleSheet.hairlineWidth,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		padding: 14,
	},
	checkboxWrapper: {
		alignItems: "center",
		justifyContent: "center",
		paddingRight: 2,
	},
	icon: {
		width: 38,
		height: 38,
		borderRadius: 19,
		alignItems: "center",
		justifyContent: "center",
	},
	content: { flex: 1, gap: 2 },
	name: { fontSize: 16, fontWeight: "600" },
	address: { fontSize: 13, lineHeight: 18 },
	actions: { flexDirection: "row", gap: 4 },
	actionBtn: { width: 32, height: 32, borderRadius: 8 },
});
