import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, TouchableOpacity } from "react-native";
import Toast from "react-native-toast-message";
import { ConfirmModal } from "@/components/modals/Confirm";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VerificationApi, {
	type IdentityDeletionState,
} from "@/features/verification/verification.api";
import {
	useIdentityDeletion,
	verificationKeys,
} from "@/features/verification/verification.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import { formatDate } from "@/services/date.service";

type Props = {
	/** Told whenever a request appears or goes, so the screen can hide what it blocks. */
	onPendingChange?: (pending: boolean) => void;
};

/**
 * Asking for the ID card photos and face video to be deleted without deleting
 * the account — for someone done with JobFling who does not want the data
 * kept. Not immediate: the server holds it 30 days, and the pending card says
 * until when and what is holding it up.
 */
export default function IdentityDeletionSection({ onPendingChange }: Props) {
	const { colors } = useTheme();
	const { t, i18n } = useTranslation();
	const queryClient = useQueryClient();
	const state = useIdentityDeletion().data ?? null;
	const [busy, setBusy] = useState(false);
	const [confirm, setConfirm] = useState<"request" | "cancel" | null>(null);

	/** What the server answered a request or a withdrawal with. */
	const apply = (next: IdentityDeletionState) =>
		queryClient.setQueryData(verificationKeys.deletion, next);

	// Whichever way the state got here — read, requested or withdrawn.
	const isPending = state ? !!state.request : null;
	useEffect(() => {
		if (isPending !== null) onPendingChange?.(isPending);
	}, [isPending, onPendingChange]);

	const submit = async () => {
		setConfirm(null);
		setBusy(true);
		try {
			const res = await VerificationApi.requestDeletion();
			if (res?.request) {
				apply({
					request: res.request,
					upcomingShiftCount: res.upcomingShiftCount,
				});
				Toast.show({
					type: "success",
					text1: t("verification.deletion.requested"),
				});
			}
		} catch {
			// The request helper already showed what went wrong.
		} finally {
			setBusy(false);
		}
	};

	const withdraw = async () => {
		setConfirm(null);
		setBusy(true);
		try {
			const res = await VerificationApi.cancelDeletion();
			if (res?.cancelled) {
				apply({ request: null, upcomingShiftCount: 0 });
				Toast.show({
					type: "success",
					text1: t("verification.deletion.cancelled"),
				});
			}
		} catch {
			// As above.
		} finally {
			setBusy(false);
		}
	};

	// Nothing until the server has answered: a delete button that turns into a
	// pending card a moment later reads like a glitch.
	if (!state) return null;
	const request = state.request;

	return (
		<View
			surface="transparent"
			style={{ alignSelf: "stretch", gap: 10, marginTop: 8 }}
		>
			{request ? (
				<View
					surface="transparent"
					style={{
						padding: 14,
						gap: 8,
						borderRadius: 14,
						borderWidth: 1,
						borderColor: colors.danger + "55",
						backgroundColor: colors.dangerSubtle,
					}}
				>
					<View
						surface="transparent"
						style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
					>
						<Feather name="trash-2" size={17} color={colors.danger} />
						<Text
							style={{
								flex: 1,
								fontWeight: "700",
								fontSize: 14,
								color: colors.text,
							}}
						>
							{t("verification.deletion.pendingTitle")}
						</Text>
					</View>
					<Text style={{ fontSize: 13, lineHeight: 19, color: colors.text }}>
						{t("verification.deletion.pendingBody", {
							date: formatDate({
								date: request.scheduledAt,
								locale: i18n.language === "en" ? "en" : "vi",
								formatOptions: {
									day: "2-digit",
									month: "2-digit",
									year: "numeric",
								},
							}),
						})}
					</Text>
					{state.upcomingShiftCount > 0 && (
						<View
							surface="transparent"
							style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}
						>
							<Feather
								name="alert-triangle"
								size={15}
								color={colors.warning}
								style={{ marginTop: 2 }}
							/>
							<Text
								style={{
									flex: 1,
									fontSize: 13,
									lineHeight: 19,
									color: colors.warning,
									fontWeight: "600",
								}}
							>
								{t("verification.deletion.upcomingWarning", {
									count: state.upcomingShiftCount,
								})}
							</Text>
						</View>
					)}
					{request.reminderCount > 0 && (
						<Text variant="muted" style={{ fontSize: 12 }}>
							{t("verification.deletion.reminded", {
								count: request.reminderCount,
							})}
						</Text>
					)}
					<TouchableOpacity
						onPress={() => setConfirm("cancel")}
						disabled={busy}
						activeOpacity={0.7}
						accessibilityRole="button"
						style={{ alignSelf: "flex-start", paddingVertical: 4 }}
					>
						{busy ? (
							<ActivityIndicator size="small" color={colors.primary} />
						) : (
							<Text
								style={{
									color: colors.primary,
									fontWeight: "700",
									fontSize: 14,
								}}
							>
								{t("verification.deletion.cancelButton")}
							</Text>
						)}
					</TouchableOpacity>
				</View>
			) : (
				<View surface="transparent" style={{ alignItems: "center", gap: 4 }}>
					<TouchableOpacity
						onPress={() => setConfirm("request")}
						disabled={busy}
						activeOpacity={0.7}
						accessibilityRole="button"
						style={{
							flexDirection: "row",
							alignItems: "center",
							gap: 6,
							paddingVertical: 6,
						}}
					>
						{busy ? (
							<ActivityIndicator size="small" color={colors.danger} />
						) : (
							<Feather name="trash-2" size={15} color={colors.danger} />
						)}
						<Text
							style={{ color: colors.danger, fontWeight: "700", fontSize: 14 }}
						>
							{t("verification.deletion.deleteButton")}
						</Text>
					</TouchableOpacity>
					<Text
						variant="muted"
						style={{
							fontSize: 12,
							lineHeight: 17,
							textAlign: "center",
							maxWidth: 340,
						}}
					>
						{t("verification.deletion.deleteHint")}
					</Text>
				</View>
			)}

			<ConfirmModal
				visible={confirm === "request"}
				variant="destructive"
				title={t("verification.deletion.confirmTitle")}
				description={t("verification.deletion.confirmDescription")}
				confirmLabel={t("verification.deletion.confirmButton")}
				onConfirm={submit}
				onCancel={() => setConfirm(null)}
			/>
			<ConfirmModal
				visible={confirm === "cancel"}
				title={t("verification.deletion.cancelTitle")}
				description={t("verification.deletion.cancelDescription")}
				confirmLabel={t("verification.deletion.cancelButton")}
				onConfirm={withdraw}
				onCancel={() => setConfirm(null)}
			/>
		</View>
	);
}
