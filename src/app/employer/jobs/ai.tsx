import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import JobAiView from "@/views/job-ai/job-ai-view";

/** /employer/jobs/ai — post a job by handing the AI everything you have. */
const JobAiPage = () => {
	const { t } = useTranslation();
	return (
		<>
			<Stack.Screen options={{ title: t("view:jobAiAssistant.screenTitle") }} />
			<JobAiView />
		</>
	);
};

export default JobAiPage;
