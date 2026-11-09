import * as FileSystem from "expo-file-system/legacy";
import { Image as ExpoImage } from "expo-image";
import * as Sharing from "expo-sharing";
import { Download, ExternalLink } from "lucide-react-native";
import { useState } from "react";
import { Platform, StyleSheet } from "react-native";
import Toast from "react-native-toast-message";
import { Button } from "@/components/ui/button";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

/**
 * VietQR renders the transfer code as an image from the bank's BIN and the
 * account number — no key, no request. `compact` is the QR with the bank's
 * logo, which is what a banking app's scanner expects.
 */
export function vietQrUrl(bin: string, accountNumber: string) {
	return `https://img.vietqr.io/image/${bin}-${accountNumber}-compact.png`;
}

export default function BankQrModal({
	visible,
	onClose,
	bin,
	accountNumber,
	bankName,
	workerName,
	onOpenBankApp,
	isOpeningBankApp,
}: {
	visible: boolean;
	onClose: () => void;
	bin: string;
	accountNumber: string;
	bankName: string;
	workerName: string;
	/** Opens the employer's own banking app; they scan the QR from there. */
	onOpenBankApp: () => void;
	isOpeningBankApp: boolean;
}) {
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	const [isSaving, setIsSaving] = useState(false);
	const url = vietQrUrl(bin, accountNumber);

	/**
	 * Downloaded to the cache, then handed to the OS share sheet — which is
	 * where "Save image" lives on both platforms. Writing to the camera roll
	 * directly would need a media-library permission this app does not ask for.
	 */
	async function handleSave() {
		if (isSaving) return;
		// Web has no cache directory or share sheet — `downloadAsync` throws there.
		// Opening the image in a tab lets the browser's own "Save image" do it.
		if (Platform.OS === "web") {
			window.open(url, "_blank", "noopener");
			return;
		}
		setIsSaving(true);
		try {
			const target = `${FileSystem.cacheDirectory}vietqr-${bin}-${accountNumber}.png`;
			const { uri } = await FileSystem.downloadAsync(url, target);
			if (!(await Sharing.isAvailableAsync())) {
				return Toast.show({ type: "error", text1: t("qr.saveFailed") });
			}
			await Sharing.shareAsync(uri, {
				mimeType: "image/png",
				UTI: "public.png",
				dialogTitle: t("qr.title", { name: workerName }),
			});
		} catch {
			Toast.show({ type: "error", text1: t("qr.saveFailed") });
		} finally {
			setIsSaving(false);
		}
	}

	return (
		<ModalUI visible={visible} onVisibleChange={onClose} mode="popup">
			<View surface="transparent" style={styles.content}>
				<Text variant="subheading" style={styles.title}>
					{t("qr.title", { name: workerName })}
				</Text>
				<Text variant="muted" style={styles.description}>
					{t("qr.description")}
				</Text>

				{/* White plate regardless of theme: a QR inverted on a dark background
            is unreadable to most scanners. */}
				<View surface="transparent" style={styles.qrPlate}>
					<ExpoImage
						source={{ uri: url }}
						style={styles.qr}
						contentFit="contain"
						transition={150}
					/>
				</View>

				<View surface="transparent" style={styles.details}>
					<Text style={styles.bankName} numberOfLines={1}>
						{bankName}
					</Text>
					<Text variant="muted" style={styles.accountNumber}>
						{accountNumber}
					</Text>
				</View>

				{/* TODO: re-enable. Opens the employer's own banking app so they can
            scan this QR from inside it. Everything behind it is in place —
            `onOpenBankApp`, VietQrService, the no-default-account prompt — only
            this button is held back.

        <Button
          onPress={onOpenBankApp}
          loading={isOpeningBankApp}
          style={styles.openBankBtn}
          icon={<ExternalLink size={16} color={colors.background} />}
          label={t("qr.openBankApp")}
        />
        */}

				<View surface="transparent" style={styles.actions}>
					<Button
						onPress={onClose}
						variant="outline"
						style={styles.actionBtn}
						label={t("translation:common.close")}
					/>
					<Button
						onPress={handleSave}
						loading={isSaving}
						variant="outline"
						style={styles.actionBtn}
						icon={<Download size={16} color={colors.primary} />}
						textStyle={{ color: colors.primary }}
						label={t("qr.save")}
					/>
				</View>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	content: { alignItems: "center", gap: 8 },
	title: { fontSize: 17, textAlign: "center" },
	description: { fontSize: 13, textAlign: "center", marginBottom: 4 },
	qrPlate: {
		backgroundColor: "#ffffff",
		borderRadius: 12,
		padding: 12,
	},
	qr: { width: 232, height: 232 },
	details: { alignItems: "center", gap: 2, marginTop: 4 },
	bankName: { fontSize: 14, fontWeight: "600", textAlign: "center" },
	accountNumber: { fontSize: 14, letterSpacing: 0.5 },
	openBankBtn: { width: "100%", marginTop: 12 },
	actions: { flexDirection: "row", gap: 12, marginTop: 8, width: "100%" },
	actionBtn: { flex: 1 },
});
