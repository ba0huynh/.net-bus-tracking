import { useMemo } from "react";
import ErrorPromptScreen from "@/components/screens/ErrorPrompt";
import LoadingScreen from "@/components/screens/Loading";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobAlertForm from "./form/job-alert-form";
import { useJobAlert } from "./job-alert.query";

export default function JobAlertView() {
	const {
		state: { auth, isLoading: isLoadingAuth },
	} = useAuth();
	const { data: jobAlert, isError, refetch } = useJobAlert();
	// Built once per alert read, not per render: the form resets whenever it
	// gets a new object, which would throw away what is being typed.
	const initialValues = useMemo(
		() =>
			jobAlert
				? {
						...jobAlert,
						// No place is a valid alert (one made with the account starts so).
						location: jobAlert.location ?? undefined,
						radius: jobAlert.radius / 1000,
					}
				: null,
		[jobAlert],
	);
	const isLoading =
		isLoadingAuth || (jobAlert === undefined && !isError && auth);
	if (isLoading) return <LoadingScreen />;
	// Not the form: opened empty after a read that failed, saving it would
	// replace an alert the worker already has with whatever is typed here.
	if (auth && jobAlert === undefined)
		return <ErrorPromptScreen onRetry={() => refetch()} />;
	return <JobAlertForm initialValues={initialValues} />;
}
