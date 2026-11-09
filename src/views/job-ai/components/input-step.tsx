import { Image } from "expo-image";
import {
	FilePlus,
	FileText,
	ImagePlus,
	Lightbulb,
	Paperclip,
	X,
} from "lucide-react-native";
import {
	Pressable,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import Section from "@/components/section";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import {
	JOB_AI_LIMITS,
	type JobAiAttachment,
} from "@/features/job-ai/job-ai.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import AiMascot from "./ai-mascot";

type Props = {
	t: (key: string, vars?: Record<string, string | number>) => string;
	text: string;
	setText: (text: string) => void;
	attachments: JobAiAttachment[];
	pickImages: () => void;
	pickPdfs: () => void;
	removeAttachment: (id: string) => void;
};

/** Step 1: everything the employer has, in any order. */
export default function InputStep({
	t,
	text,
	setText,
	attachments,
	pickImages,
	pickPdfs,
	removeAttachment,
}: Props) {
	const { colors } = useTheme();
	const { width } = useWindowDimensions();

	return (
		<>
			<View
				surface="transparent"
				style={[styles.hero, { backgroundColor: colors.primarySubtle }]}
			>
				<AiMascot width={Math.min(width - 64, 400)} />
				<Text style={[styles.heroTitle, { color: colors.text }]}>
					{t("title")}
				</Text>
				<Text variant="muted" style={styles.heroText}>
					{t("subtitle")}
				</Text>
			</View>

			<Section title={t("contentSection")} Icon={FileText}>
				<Input
					textarea={10}
					value={text}
					onChangeText={(value) =>
						setText(value.slice(0, JOB_AI_LIMITS.textLength))
					}
					placeholder={t("contentPlaceholder")}
				/>
				<Text variant="caption" style={styles.counter}>
					{`${text.length}/${JOB_AI_LIMITS.textLength}`}
				</Text>
			</Section>

			<Section title={t("filesSection")} Icon={Paperclip}>
				<Text variant="muted" style={styles.hint}>
					{t("filesHint")}
				</Text>
				<View surface="transparent" style={styles.pickRow}>
					<PickButton
						label={t("addImages")}
						Icon={ImagePlus}
						onPress={pickImages}
					/>
					<PickButton label={t("addPdf")} Icon={FilePlus} onPress={pickPdfs} />
				</View>
				{attachments.length > 0 && (
					<View surface="transparent" style={styles.tiles}>
						{attachments.map((file) => (
							<View
								key={file.id}
								surface="surface"
								style={[styles.tile, { borderColor: colors.border }]}
							>
								{file.kind === "image" ? (
									<Image
										source={{ uri: file.uri }}
										style={styles.tileImage}
										contentFit="cover"
									/>
								) : (
									<View surface="transparent" style={styles.pdfTile}>
										<View style={styles.pdfBadge}>
											<Text style={styles.pdfBadgeText}>PDF</Text>
										</View>
										<Text
											variant="caption"
											numberOfLines={2}
											style={styles.pdfName}
										>
											{file.name ?? "PDF"}
										</Text>
									</View>
								)}
								<TouchableOpacity
									accessibilityRole="button"
									accessibilityLabel={t("removeFile")}
									onPress={() => removeAttachment(file.id)}
									style={styles.remove}
									hitSlop={8}
								>
									<X size={14} color="#fff" />
								</TouchableOpacity>
							</View>
						))}
					</View>
				)}
			</Section>

			<View
				surface="surface"
				style={[styles.tips, { borderColor: colors.border }]}
			>
				<View surface="transparent" style={styles.tipsHead}>
					<Lightbulb size={18} color={colors.warning} />
					<Text style={[styles.tipsTitle, { color: colors.text }]}>
						{t("tipsTitle")}
					</Text>
				</View>
				<View surface="transparent" style={styles.chips}>
					{["tipTitle", "tipPlace", "tipTime", "tipPay", "tipPeople"].map(
						(key) => (
							<View
								key={key}
								surface="transparent"
								style={[styles.chip, { borderColor: colors.border }]}
							>
								<Text variant="caption" style={{ color: colors.text }}>
									{t(key)}
								</Text>
							</View>
						),
					)}
				</View>
				<Text variant="caption">{t("privacyNote")}</Text>
			</View>
		</>
	);
}

function PickButton({
	label,
	Icon,
	onPress,
	disabled,
}: {
	label: string;
	Icon: typeof ImagePlus;
	onPress: () => void;
	disabled?: boolean;
}) {
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			disabled={disabled}
			accessibilityRole="button"
			style={({ pressed }) => [
				styles.pick,
				{
					borderColor: colors.primary + "55",
					backgroundColor: pressed ? colors.primarySubtle : colors.background,
					opacity: disabled ? 0.5 : 1,
				},
			]}
		>
			<Icon size={20} color={colors.primary} />
			<Text style={[styles.pickLabel, { color: colors.primary }]}>{label}</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	hero: {
		borderRadius: 20,
		paddingHorizontal: 16,
		paddingTop: 12,
		paddingBottom: 20,
		alignItems: "center",
		gap: 6,
	},
	heroTitle: { fontSize: 22, fontWeight: "800", textAlign: "center" },
	heroText: {
		fontSize: 15,
		lineHeight: 22,
		textAlign: "center",
		maxWidth: 520,
	},
	counter: { alignSelf: "flex-end", marginTop: 4 },
	hint: { fontSize: 14, lineHeight: 20, marginBottom: 10 },
	pickRow: { flexDirection: "row", gap: 10 },
	pick: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		height: 52,
		borderRadius: 14,
		borderWidth: 1.5,
		borderStyle: "dashed",
	},
	pickLabel: { fontSize: 15, fontWeight: "700" },
	tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
	tile: {
		width: 92,
		height: 92,
		borderRadius: 12,
		borderWidth: 1,
		overflow: "hidden",
	},
	tileImage: { width: "100%", height: "100%" },
	pdfTile: { flex: 1, padding: 8, gap: 6, justifyContent: "center" },
	pdfBadge: {
		alignSelf: "flex-start",
		backgroundColor: "#EF4444",
		borderRadius: 6,
		paddingHorizontal: 6,
		paddingVertical: 2,
	},
	pdfBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
	pdfName: { fontSize: 11, lineHeight: 14 },
	remove: {
		position: "absolute",
		top: 4,
		right: 4,
		width: 22,
		height: 22,
		borderRadius: 11,
		backgroundColor: "rgba(15,23,42,0.65)",
		alignItems: "center",
		justifyContent: "center",
	},
	tips: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
	tipsHead: { flexDirection: "row", alignItems: "center", gap: 8 },
	tipsTitle: { fontSize: 15, fontWeight: "700" },
	chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	chip: {
		borderWidth: 1,
		borderRadius: 999,
		paddingHorizontal: 10,
		paddingVertical: 4,
	},
});
