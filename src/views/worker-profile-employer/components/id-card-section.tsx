import { IdCard, ShieldCheck } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import { ImagePreviewModal } from "@/components/image-preview-modal";
import Section from "@/components/section";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { WorkerProfileEmployerType } from "@/features/job/types/worker-profile-employer.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/**
 * The worker's ID card, for jobs where they agreed to show it.
 *
 * Nothing at all when they did not agree — the "this job" section already says
 * so. When they agreed but there is nothing to show (no documents submitted, or
 * they are no longer on the job), a short note rather than an empty frame.
 * The links expire after a few minutes; reopening the profile fetches new ones.
 */
export default function IdCardSection({
	consented,
	idCard,
}: {
	consented: boolean;
	idCard: WorkerProfileEmployerType["idCard"];
}) {
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	const [previewUri, setPreviewUri] = useState<string | null>(null);

	if (!consented) return null;

	return (
		<Section title={t("idCard.title")} Icon={IdCard}>
			<View
				surface="surface"
				style={[styles.card, { borderColor: colors.border }]}
			>
				{idCard ? (
					<>
						<View surface="transparent" style={styles.sides}>
							{(["front", "back"] as const).map((side) => (
								<TouchableOpacity
									key={side}
									style={styles.side}
									activeOpacity={0.8}
									onPress={() => setPreviewUri(idCard[side])}
									accessibilityRole="imagebutton"
									accessibilityLabel={t(`idCard.${side}`)}
								>
									<Image
										source={idCard[side]}
										style={[
											styles.image,
											{ backgroundColor: colors.background },
										]}
										contentFit="cover"
									/>
									<Text variant="muted" style={styles.sideLabel}>
										{t(`idCard.${side}`)}
									</Text>
								</TouchableOpacity>
							))}
						</View>
						<View surface="transparent" style={styles.note}>
							<ShieldCheck size={14} color={colors.textMuted} />
							<Text variant="muted" style={styles.noteText}>
								{t("idCard.privacyNote")}
							</Text>
						</View>
					</>
				) : (
					<Text variant="muted" style={styles.noteText}>
						{t("idCard.unavailable")}
					</Text>
				)}
			</View>

			<ImagePreviewModal uri={previewUri} onClose={() => setPreviewUri(null)} />
		</Section>
	);
}

const styles = StyleSheet.create({
	card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 10 },
	sides: { flexDirection: "row", gap: 10 },
	side: { flex: 1, gap: 6 },
	// ID-1 card proportions, so the whole card shows without cropping much.
	image: { width: "100%", aspectRatio: 1.586, borderRadius: 8 },
	sideLabel: { fontSize: 12, textAlign: "center" },
	note: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
	noteText: { flex: 1, fontSize: 12, lineHeight: 17 },
});
