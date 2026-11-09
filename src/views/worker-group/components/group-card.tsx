import { ChevronRight, Pencil, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { WorkerGroupType } from "@/features/worker-group/worker-group.api";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import GroupDetailPanel from "./group-detail-panel";

export default function GroupCard({
	group,
	onEdit,
	onDelete,
}: {
	group: WorkerGroupType;
	onEdit: () => void;
	onDelete: () => void;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("screens.groups.");
	const [expanded, setExpanded] = useState(false);
	// Reanimated rather than the legacy Animated API: the old code built a new
	// Animated.Value on every render, so the chevron restarted from 0 each pass
	// and never held its rotation.
	const rotate = useSharedValue(0);
	const chevronStyle = useAnimatedStyle(() => ({
		transform: [{ rotate: `${rotate.value * 90}deg` }],
	}));

	const toggle = () => {
		rotate.value = withTiming(expanded ? 0 : 1, { duration: 180 });
		setExpanded((e) => !e);
	};

	return (
		<View
			surface="surface"
			style={[styles.card, { borderColor: colors.border }]}
		>
			<TouchableOpacity
				style={styles.header}
				onPress={toggle}
				activeOpacity={0.8}
			>
				<Animated.View style={chevronStyle}>
					<ChevronRight size={18} color={colors.textMuted} />
				</Animated.View>

				<View surface="transparent" style={styles.heading}>
					<Text style={styles.name}>{group.name}</Text>
					{group.isAutoVerified && (
						<View
							surface="transparent"
							style={[styles.badge, { backgroundColor: colors.primary + "22" }]}
						>
							<Text variant="primary" style={styles.badgeText}>
								{t("autoVerified")}
							</Text>
						</View>
					)}
				</View>

				<View surface="transparent" style={styles.actions}>
					<Button
						onPress={onEdit}
						variant="ghost"
						size="icon"
						accessibilityLabel={t("translation:common.save")}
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
			</TouchableOpacity>

			{expanded && <GroupDetailPanel groupId={group.id} />}
		</View>
	);
}

const styles = StyleSheet.create({
	card: {
		borderRadius: 14,
		overflow: "hidden",
		borderWidth: StyleSheet.hairlineWidth,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		padding: 14,
	},
	heading: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		flexWrap: "wrap",
		gap: 8,
	},
	name: { fontSize: 16, fontWeight: "600" },
	badge: {
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 99,
	},
	badgeText: { fontSize: 11, fontWeight: "600" },
	actions: { flexDirection: "row", gap: 4 },
	actionBtn: { width: 32, height: 32, borderRadius: 8 },
});
