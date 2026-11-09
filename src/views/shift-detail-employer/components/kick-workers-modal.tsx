import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";

/**
 * Asks before taking workers off a shift, and lets the employer say why.
 *
 * The workers are told either way; the reason, when given, goes into what
 * they are told. One worker by name, several by count.
 */
export default function KickWorkersModal({
	names,
	onConfirm,
	onCancel,
	title,
	description,
	confirmLabel,
}: {
	names: string[];
	onConfirm: (reason?: string) => void;
	onCancel: () => void;
	/** Overrides for other places that let a worker go, e.g. off a whole job. */
	title?: string;
	description?: string;
	confirmLabel?: string;
}) {
	const { t } = useTranslation();
	const [reason, setReason] = useState("");

	return (
		<ModalUI
			visible
			mode="popup"
			onVisibleChange={(open) => !open && onCancel()}
		>
			<Text variant="subheading" style={styles.title}>
				{title ?? t("WorkerItem.removeTitle")}
			</Text>
			<Text variant="muted" style={styles.body}>
				{description ??
					(names.length === 1
						? t("WorkerItem.removeDescription", { name: names[0] })
						: t("WorkerItem.removeManyDescription", { count: names.length }))}
			</Text>
			<View surface="transparent" style={styles.field}>
				<Text variant="muted" style={styles.label}>
					{t("WorkerItem.reasonLabel")}
				</Text>
				<Input
					value={reason}
					onChangeText={setReason}
					placeholder={t("WorkerItem.reasonPlaceholder")}
					textarea={3}
					maxLength={500}
				/>
			</View>
			<View surface="transparent" style={styles.actions}>
				<Button
					variant="outline"
					size="sm"
					style={styles.action}
					label={t("WorkerItem.keep")}
					onPress={onCancel}
				/>
				<Button
					variant="destructive"
					size="sm"
					style={styles.action}
					label={confirmLabel ?? t("WorkerItem.removeConfirm")}
					onPress={() => onConfirm(reason.trim() || undefined)}
				/>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	title: { fontWeight: "700", marginBottom: 8 },
	body: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
	field: { gap: 6 },
	label: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.5,
	},
	actions: { flexDirection: "row", gap: 10, marginTop: 16 },
	action: { flex: 1 },
});
