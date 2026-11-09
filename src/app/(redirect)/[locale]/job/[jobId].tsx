import { router, useLocalSearchParams } from "expo-router";

export default function Redirect() {
	const { jobId } = useLocalSearchParams<{ jobId: string }>();

	router.replace(`/job/${jobId}`);
	return <></>;
}
