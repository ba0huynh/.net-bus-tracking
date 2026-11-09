import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import PostJobMascot from "@/components/mascot/post-job-mascot";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";

/**
 * What the employer sees where their job list would be: Flingo holding up a
 * blank job post, and a line pointing at the button above.
 *
 * No "post a job" button of its own: the header above carries one at all times,
 * and this sits directly beneath it — two buttons a few points apart, doing the
 * same thing, only ever both visible in this one state.
 */
export default function HomeEmployerEmpty({ orgTitle }: { orgTitle?: string }) {
	const { t } = useTranslation();

	return (
		<View surface="background" style={emptyStyles.root}>
			<PostJobMascot />
			{orgTitle && (
				<Text variant="subheading" style={emptyStyles.orgTitle}>
					{orgTitle}
				</Text>
			)}
			<Text variant="subheading" style={emptyStyles.title}>
				{t("screens.employerPostJob.jobList.noJobs")}
			</Text>
			<Text variant="muted" style={emptyStyles.desc}>
				{t("screens.employerPostJob.jobList.noJobsHint")}
			</Text>
		</View>
	);
}

const emptyStyles = StyleSheet.create({
	root: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 32,
		paddingVertical: 40,
		gap: 8,
	},
	orgTitle: { textAlign: "center" },
	title: { textAlign: "center", marginTop: 4 },
	desc: { textAlign: "center", maxWidth: 360 },
});
