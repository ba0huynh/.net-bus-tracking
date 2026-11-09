import { Check, MapPin } from "lucide-react-native";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { Button } from "@/components/ui/button";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { JobAiDraftPlace } from "@/features/job-ai/job-ai.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/**
 * Which of the job's places a shift is at: "Tất cả địa điểm" (none picked) or
 * some of them — the same choice as the shift form's place popup.
 */
export default function ShiftPlaceModal({
	visible,
	onClose,
	places,
	selectedIds,
	onChange,
}: {
	visible: boolean;
	onClose: () => void;
	places: JobAiDraftPlace[];
	selectedIds: string[];
	onChange: (ids: string[]) => void;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("view:shiftCreate.");
	const all = selectedIds.length === 0;

	const toggle = (id: string) =>
		onChange(
			selectedIds.includes(id)
				? selectedIds.filter((x) => x !== id)
				: [...selectedIds, id],
		);

	const row = (
		key: string,
		title: string,
		subtitle: string | null,
		on: boolean,
		onPress: () => void,
		pin = true,
	) => (
		<TouchableOpacity
			key={key}
			onPress={onPress}
			activeOpacity={0.7}
			accessibilityRole="checkbox"
			accessibilityState={{ checked: on }}
			style={[
				styles.row,
				{
					borderColor: on ? colors.primary : colors.border,
					backgroundColor: on ? colors.primarySubtle : colors.surface,
				},
			]}
		>
			{pin && (
				<MapPin size={18} color={on ? colors.primary : colors.textMuted} />
			)}
			<View surface="transparent" style={{ flex: 1 }}>
				<Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
					{title}
				</Text>
				{subtitle ? (
					<Text variant="caption" numberOfLines={2}>
						{subtitle}
					</Text>
				) : null}
			</View>
			<View
				surface="transparent"
				style={[
					styles.check,
					{
						borderColor: on ? colors.primary : colors.border,
						backgroundColor: on ? colors.primary : "transparent",
					},
				]}
			>
				{on && <Check size={14} color="#fff" />}
			</View>
		</TouchableOpacity>
	);

	return (
		<ModalUI visible={visible} onVisibleChange={(v) => !v && onClose()}>
			<View surface="transparent" style={styles.content}>
				<Text style={[styles.heading, { color: colors.text }]}>
					{t("place.label")}
				</Text>
				<ScrollView
					style={styles.list}
					contentContainerStyle={styles.listContent}
				>
					{row(
						"__all",
						t("place.allPlaces"),
						null,
						all,
						() => onChange([]),
						false,
					)}
					{places.map((place) =>
						row(
							place.id,
							place.name || place.address,
							place.name ? place.address : null,
							selectedIds.includes(place.id),
							() => toggle(place.id),
						),
					)}
				</ScrollView>
				<Button onPress={onClose}>{t("common:done")}</Button>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	content: { padding: 20, gap: 14 },
	heading: { fontSize: 18, fontWeight: "700" },
	list: { maxHeight: 360 },
	listContent: { gap: 8 },
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		padding: 12,
		borderRadius: 12,
		borderWidth: 1.5,
	},
	title: { fontSize: 14, fontWeight: "600" },
	check: {
		width: 22,
		height: 22,
		borderRadius: 6,
		borderWidth: 2,
		alignItems: "center",
		justifyContent: "center",
	},
});
