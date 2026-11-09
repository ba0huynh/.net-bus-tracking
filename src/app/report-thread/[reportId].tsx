import { Stack, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";
import ReportThreadView from "@/views/report-thread/report-thread-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

/** A report's discussion, opened from the "replies" row under the report. */
const ReportThreadPage = () => {
	const { t } = useTranslation();

	const params = useLocalSearchParams<{
		reportId: string;
		type?: string;
		createdAt?: string;
		note?: string;
		title?: string;
		mediaUrl?: string;
		mediaType?: "photo" | "video";
		authorId?: string;
		authorName?: string;
		authorImage?: string;
	}>();

	const content = (
		<>
			<Stack.Screen
				options={{
					...useDefaultScreenOptions(),
					title: t("components.reportThread.title"),
				}}
			/>
			<ReportThreadView {...params} />
		</>
	);

	return content;
};

export default withRequireAuth(ReportThreadPage);
