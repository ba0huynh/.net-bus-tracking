import { Feather } from "@expo/vector-icons";
import type * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import CardZone from "./CardZone";

function useStyles() {
	const { colors } = useTheme();

	return StyleSheet.create({
		container: { paddingHorizontal: 24, paddingBottom: 16 },

		title: {
			fontSize: 26,
			fontWeight: "800",
			marginBottom: 8,
			letterSpacing: -0.3,
		},
		subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 24 },

		swapBtn: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "center",
			gap: 8,
			borderRadius: 10,
			borderWidth: 1,
			borderColor: colors.primary,
			backgroundColor: colors.primarySubtle,
			paddingVertical: 10,
			marginBottom: 16,
		},
		swapText: { fontSize: 13, fontWeight: "700" },

		tipsBox: {
			backgroundColor: colors.primarySubtle,
			borderRadius: 14,
			padding: 16,
			gap: 10,
			borderWidth: 1,
			borderColor: colors.primary,
		},
		tipsTitle: {
			fontSize: 13,
			fontWeight: "700",
			textTransform: "uppercase",
			letterSpacing: 0.5,
			marginBottom: 2,
		},
		tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
		tipDot: { width: 5, height: 5, borderRadius: 3, marginTop: 5 },
		tipText: { fontSize: 13, flex: 1, lineHeight: 19 },
	});
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface IdCardUploadProps {
	frontImg: ImagePicker.ImagePickerAsset | null;
	backImg: ImagePicker.ImagePickerAsset | null;
	onPickFrontFromLibrary: () => void;
	onPickBackFromLibrary: () => void;
	onPickFrontFromCamera: () => void;
	onPickBackFromCamera: () => void;
	onSwapSides: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function IdCardUpload({
	frontImg,
	backImg,
	onPickFrontFromLibrary,
	onPickBackFromLibrary,
	onPickFrontFromCamera,
	onPickBackFromCamera,
	onSwapSides,
}: IdCardUploadProps) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const s = useStyles();

	return (
		<ScrollView
			contentContainerStyle={s.container}
			showsVerticalScrollIndicator={false}
		>
			<Text style={s.title}>{t("verification.idCard.title")}</Text>
			<Text variant="muted" style={s.subtitle}>
				{t("verification.idCard.subtitle")}
			</Text>

			<CardZone
				label={t("verification.idCard.frontLabel")}
				placeholder={t("verification.idCard.frontPlaceholder")}
				img={frontImg}
				onPickFromLibrary={onPickFrontFromLibrary}
				onPickFromCamera={onPickFrontFromCamera}
			/>
			<CardZone
				label={t("verification.idCard.backLabel")}
				placeholder={t("verification.idCard.backPlaceholder")}
				img={backImg}
				onPickFromLibrary={onPickBackFromLibrary}
				onPickFromCamera={onPickBackFromCamera}
			/>

			<Pressable onPress={onSwapSides} style={s.swapBtn}>
				<Feather name="refresh-cw" size={14} color={colors.primary} />
				<Text variant="primary" style={s.swapText}>
					{t("verification.idCard.swapSides")}
				</Text>
			</Pressable>

			<View surface="transparent" style={s.tipsBox}>
				<Text variant="primary" style={s.tipsTitle}>
					{t("verification.idCard.tipsTitle")}
				</Text>
				{(
					t("verification.idCard.tips", { returnObjects: true }) as string[]
				).map((tip) => (
					<View surface="transparent" key={tip} style={s.tipRow}>
						<View
							surface="transparent"
							style={[s.tipDot, { backgroundColor: colors.primary }]}
						/>
						<Text variant="muted" style={s.tipText}>
							{tip}
						</Text>
					</View>
				))}
			</View>
		</ScrollView>
	);
}
