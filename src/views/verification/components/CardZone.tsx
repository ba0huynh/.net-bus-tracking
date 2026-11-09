import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import type * as ImagePicker from "expo-image-picker";
import { t } from "i18next";
import { Pressable, StyleSheet } from "react-native";

import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

const CardZone = ({
	img,
	onPickFromLibrary,
	onPickFromCamera,
	label,
	placeholder,
}: {
	img: ImagePicker.ImagePickerAsset | null;
	onPickFromLibrary: () => void;
	onPickFromCamera: () => void;
	label: string;
	placeholder: string;
}) => {
	const { colors } = useTheme();
	const s = useStyles();
	return (
		<View surface="transparent" style={s.zoneContainer}>
			<Text variant="default" style={[s.zoneLabel]}>
				{label}
			</Text>

			<Pressable onPress={onPickFromLibrary} style={s.cardZone}>
				{img ? (
					<>
						<Image source={img.uri} style={s.cardPreview} contentFit="cover" />
						<View surface="transparent" style={s.cardOverlay}>
							{/* Green stays: it's a success/confirmed state colour, not a brand token */}
							<CardCorners color="#34D399" />
						</View>
						<View surface="transparent" style={s.retakeTag}>
							<Feather name="refresh-cw" size={12} color="#fff" />
							<Text style={s.retakeTagText}>
								{t("verification.idCard.retake")}
							</Text>
						</View>
					</>
				) : (
					<View surface="transparent" style={s.cardEmpty}>
						<CardCorners color={colors.border} />
						<View surface="transparent" style={s.cardEmptyInner}>
							<MaterialCommunityIcons
								name="credit-card-outline"
								size={40}
								color={colors.border}
							/>
							<Text variant="muted" style={{ fontSize: 15, fontWeight: "600" }}>
								{placeholder}
							</Text>
						</View>
					</View>
				)}
			</Pressable>

			<View surface="transparent" style={s.actionRow}>
				<Pressable onPress={onPickFromCamera} style={s.actionBtn}>
					<Feather name="camera" size={14} color={colors.text} />
					<Text style={s.actionText}>{t("verification.idCard.camera")}</Text>
				</Pressable>
				<Pressable onPress={onPickFromLibrary} style={s.actionBtn}>
					<Feather name="image" size={14} color={colors.text} />
					<Text style={s.actionText}>{t("verification.idCard.library")}</Text>
				</Pressable>
			</View>
		</View>
	);
};

const CardCorners = ({ color = "#fff" }: { color?: string }) => (
	<>
		<View
			surface="transparent"
			style={[cs.corner, cs.tl, { borderColor: color }]}
		/>
		<View
			surface="transparent"
			style={[cs.corner, cs.tr, { borderColor: color }]}
		/>
		<View
			surface="transparent"
			style={[cs.corner, cs.bl, { borderColor: color }]}
		/>
		<View
			surface="transparent"
			style={[cs.corner, cs.br, { borderColor: color }]}
		/>
	</>
);

const cs = StyleSheet.create({
	corner: { position: "absolute", width: 28, height: 28 },
	tl: {
		top: 0,
		left: 0,
		borderTopWidth: 3,
		borderLeftWidth: 3,
		borderTopLeftRadius: 6,
	},
	tr: {
		top: 0,
		right: 0,
		borderTopWidth: 3,
		borderRightWidth: 3,
		borderTopRightRadius: 6,
	},
	bl: {
		bottom: 0,
		left: 0,
		borderBottomWidth: 3,
		borderLeftWidth: 3,
		borderBottomLeftRadius: 6,
	},
	br: {
		bottom: 0,
		right: 0,
		borderBottomWidth: 3,
		borderRightWidth: 3,
		borderBottomRightRadius: 6,
	},
});

function useStyles() {
	const { colors } = useTheme();

	return StyleSheet.create({
		zoneContainer: { marginBottom: 20 },
		zoneLabel: { fontSize: 14, fontWeight: "600", marginBottom: 10 },

		cardZone: {
			width: "100%",
			aspectRatio: 85 / 54,
			borderRadius: 16,
			overflow: "hidden",
			backgroundColor: colors.surface,
		},
		cardPreview: { ...StyleSheet.absoluteFill },
		cardOverlay: { ...StyleSheet.absoluteFill, padding: 12 },

		retakeTag: {
			position: "absolute",
			bottom: 10,
			right: 10,
			backgroundColor: "rgba(0,0,0,0.5)", // intentionally opaque scrim
			borderRadius: 20,
			flexDirection: "row",
			alignItems: "center",
			paddingHorizontal: 10,
			paddingVertical: 5,
			gap: 5,
		},
		retakeTagText: { fontSize: 12, color: "#fff", fontWeight: "600" },

		cardEmpty: {
			flex: 1,
			borderRadius: 16,
			borderWidth: 2,
			borderColor: colors.border,
			borderStyle: "dashed",
			padding: 16,
			alignItems: "center",
			justifyContent: "center",
		},
		cardEmptyInner: { alignItems: "center", gap: 6 },

		actionRow: { flexDirection: "row", gap: 8, marginTop: 8 },
		actionBtn: {
			flexDirection: "row",
			alignItems: "center",
			gap: 6,
			paddingHorizontal: 10,
			paddingVertical: 6,
			borderRadius: 8,
			backgroundColor: colors.surface,
		},
		actionText: { fontSize: 12, fontWeight: "600" },
	});
}
export default CardZone;
