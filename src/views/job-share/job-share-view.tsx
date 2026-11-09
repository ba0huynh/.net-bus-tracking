import { router, useLocalSearchParams } from "expo-router";
import { BriefcaseBusiness, LinkIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import env from "@/../env";
import DesktopBackBar from "@/components/desktop-back-bar";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import api from "@/utils/api";

type SharedJob = {
	id: string;
	title: string | null;
	visibility: "public" | "private" | string;
	status: string | null;
	invitedBy: { id: string; name: string };
};

/**
 * Where a shared job link lands — `/chia-se-viec-lam/:shareId`.
 *
 * Reached from a universal / app link on a phone with the app, or in the web
 * build without it. A public job, or one the viewer is already on, goes
 * straight to the job; a private one shows who invited them first, the same
 * as the website does, since that is what lets them see it at all.
 */
export default function JobShareView() {
	const { jobShareId } = useLocalSearchParams<{ jobShareId: string }>();
	const { t } = useTranslate("view:jobShare.");
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const {
		state: { auth, isLoading: isPendingAuth },
	} = useAuth();

	const [job, setJob] = useState<SharedJob | null>(null);
	const [state, setState] = useState<
		"loading" | "ready" | "invalid" | "failed"
	>("loading");

	const load = async () => {
		if (!jobShareId) return setState("invalid");
		setState("loading");
		try {
			// With the token when there is one: the server checks whether the viewer
			// is already on the job, which keeps an expired link working for them.
			const res = await api.fetch(
				`${env.API_URL}/jobs/share/${encodeURIComponent(jobShareId)}`,
				{ method: "GET", token: auth?.session.token, silentMessage: true },
			);
			if (!res.ok) return setState(res.status === 404 ? "invalid" : "failed");
			const shared = (await res.json()) as SharedJob | null;
			if (!shared) return setState("invalid");

			if (shared.visibility === "public" || shared.status === "joined") {
				router.replace(`/job/${shared.id}`);
				return;
			}
			setJob(shared);
			setState("ready");
		} catch {
			setState("failed");
		}
	};

	useEffect(() => {
		// Waits for the session so a member of a private job is recognised.
		if (isPendingAuth) return;
		load();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [jobShareId, isPendingAuth, auth?.session.token]);

	const goHome = () => router.replace("/");

	return (
		<>
			<DesktopBackBar />
			<View
				style={[
					styles.container,
					{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
				]}
			>
				{state === "loading" ? (
					<ActivityIndicator color={colors.primary} />
				) : (
					<View
						surface="transparent"
						style={[
							styles.card,
							{ backgroundColor: colors.surface, borderColor: colors.border },
						]}
					>
						<View
							surface="transparent"
							style={[styles.icon, { backgroundColor: colors.primary + "1A" }]}
						>
							{state === "ready" ? (
								<BriefcaseBusiness size={26} color={colors.primary} />
							) : (
								<LinkIcon size={26} color={colors.textMuted} />
							)}
						</View>

						{state === "ready" && job ? (
							<>
								<Text variant="subheading" style={styles.title}>
									{t("inviteTitle")}
								</Text>
								<Text style={styles.jobTitle}>{job.title || t("untitled")}</Text>
								<Text variant="muted" style={styles.subtle}>
									{t("invitedBy", { name: job.invitedBy.name })}
								</Text>
								<Button
									label={t("viewJob")}
									onPress={() => router.replace(`/job/${job.id}`)}
									style={styles.button}
								/>
							</>
						) : (
							<>
								<Text variant="subheading" style={styles.title}>
									{state === "failed" ? t("failedTitle") : t("invalidTitle")}
								</Text>
								<Text variant="muted" style={styles.subtle}>
									{state === "failed"
										? t("failedDescription")
										: t("invalidDescription")}
								</Text>
								{state === "failed" && (
									<Button
										label={t("retry")}
										onPress={load}
										style={styles.button}
									/>
								)}
								<Button
									variant="outline"
									label={t("goHome")}
									onPress={goHome}
									style={styles.button}
								/>
							</>
						)}
					</View>
				)}
			</View>
		</>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 20,
	},
	card: {
		width: "100%",
		maxWidth: 420,
		alignItems: "center",
		borderRadius: 20,
		borderWidth: StyleSheet.hairlineWidth,
		padding: 24,
		gap: 8,
	},
	icon: {
		width: 56,
		height: 56,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 8,
	},
	title: { fontSize: 18, fontWeight: "700", textAlign: "center" },
	jobTitle: { fontSize: 16, fontWeight: "600", textAlign: "center" },
	subtle: { fontSize: 14, textAlign: "center", lineHeight: 20 },
	button: { alignSelf: "stretch", marginTop: 8 },
});
