import { Zap } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import Toast from "react-native-toast-message";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { setJobAutoApply } from "@/features/job/job-detail-worker.actions";
import type { JobDetailWorkerType } from "@/features/job/types/job-detail-worker.type";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * "Take this job's new shifts for me" — the worker's switch for auto-apply.
 *
 * Only offered to someone who is on the job: the server refuses to turn it on
 * for anyone else, and the screen does not show the control to them.
 *
 * The switch shows a value of its own, set in the same render as the tap. Read
 * straight off the cached job it arrived a beat late, and an iOS switch that is
 * told its old value while its thumb is moving snaps back and forward again —
 * the jitter. Nor is it ever disabled while saving: changing `disabled`
 * mid-animation makes it stutter too. Taps during a save are queued instead,
 * and the last one wins. The cached job still decides it whenever nothing is
 * being saved, so a pull-to-refresh or a refusal shows through.
 */
export function AutoApplyRow({ job }: { job: JobDetailWorkerType }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const {
		state: { auth },
	} = useAuth();
	const [checked, setChecked] = useState(job.isAutoApply);
	/** A request is out. Refs, not state: changing them must not re-render. */
	const isSaving = useRef(false);
	/** The value the worker last tapped to, which is what ends up saved. */
	const wanted = useRef(job.isAutoApply);

	// Follow the cached job — a refresh, a refusal put back — but not while a
	// save is under way, when the tap is the newer truth.
	useEffect(() => {
		if (isSaving.current) return;
		wanted.current = job.isAutoApply;
		setChecked(job.isAutoApply);
	}, [job.isAutoApply]);

	async function handleChange(enabled: boolean) {
		if (!auth) return;
		setChecked(enabled);
		wanted.current = enabled;
		// One request at a time; the loop below sends this one when it is free.
		if (isSaving.current) return;
		isSaving.current = true;
		let sent: boolean;
		let ok = true;
		do {
			sent = wanted.current;
			ok = await setJobAutoApply({
				jobId: job.id,
				token: auth.session.token,
				enabled: sent,
			});
		} while (ok && wanted.current !== sent);
		isSaving.current = false;
		if (!ok) {
			// The cached job has been put back; show what it says.
			wanted.current = !sent;
			setChecked(!sent);
			Toast.show({
				type: "error",
				text1: t("screens.jobDetail.autoApplyFailed"),
			});
		}
	}

	return (
		<TouchableOpacity
			activeOpacity={0.75}
			onPress={() => void handleChange(!checked)}
			style={[
				styles.row,
				{ borderColor: colors.border, backgroundColor: colors.surface },
			]}
			accessibilityRole="switch"
			accessibilityState={{ checked }}
			accessibilityLabel={t("screens.jobDetail.autoApplyTitle")}
		>
			<View
				surface="transparent"
				style={[styles.icon, { backgroundColor: colors.primary + "1A" }]}
			>
				<Zap size={18} color={colors.primary} />
			</View>
			<View surface="transparent" style={styles.text}>
				<Text style={[styles.title, { color: colors.text }]}>
					{t("screens.jobDetail.autoApplyTitle")}
				</Text>
				<Text variant="muted" style={styles.subtitle}>
					{t("screens.jobDetail.autoApplySubtitle")}
				</Text>
			</View>
			<View surface="transparent" pointerEvents="none">
				<Switch checked={checked} accessible={false} />
			</View>
		</TouchableOpacity>
	);
}

const styles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		padding: 12,
		borderRadius: 14,
		borderWidth: 1,
	},
	icon: {
		width: 36,
		height: 36,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
	},
	text: { flex: 1, gap: 2 },
	title: { fontSize: 14, fontWeight: "700" },
	subtitle: { fontSize: 12, lineHeight: 16 },
});
