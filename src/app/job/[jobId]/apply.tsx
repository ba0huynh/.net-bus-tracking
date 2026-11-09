import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";
import ApplicationFormView from "@/views/application-form/application-form-view";
import { useApplicationFormStore } from "@/views/application-form/application-form.store";
import { withRequireAuth } from "@/components/screens/RequireAuth";

const ApplicationFormPage = () => {
	const { t } = useTranslation();
	const onClose = useApplicationFormStore((state) => state.onClose);

	const content = (
		<>
			<Stack.Screen
				options={{
					...useDefaultScreenOptions({
						// Through the form's own close, not a bare `router.back()`: the job
						// screen underneath owns the form and closes the page itself once
						// it has cleared it, so popping here as well would pop twice.
						onBack: onClose,
					}),
					title: t("screens.jobDetail.applicationForm"),
				}}
			/>
			<ApplicationFormView />
		</>
	);

	return content;
};

export default withRequireAuth(ApplicationFormPage);
