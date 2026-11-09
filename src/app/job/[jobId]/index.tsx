import { router, Stack } from "expo-router";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";
import JobDetailWorkerView from "@/views/job-detail-worker/job-detail-worker-view";

const JobDetailWorkerPage = () => {

	const content = (
		<>
			{/* The header comes from the stack (iOS only, per useDefaultScreenOptions)
          rather than from inside the scroll view. A job can be opened from a
          share link with nothing behind it, so back falls through to home. */}
			<Stack.Screen
				options={useDefaultScreenOptions({
					onBack: () => {
						if (router.canGoBack()) router.back();
						else router.replace("/");
					},
				})}
			/>
			<JobDetailWorkerView />
		</>
	);

	return content;
};

export default JobDetailWorkerPage;
