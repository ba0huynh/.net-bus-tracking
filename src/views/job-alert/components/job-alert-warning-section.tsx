import { StyleSheet } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useNotification } from "@/hooks/contexts/notification.context";
import useTranslate from "@/hooks/translate.hook";
import type useJobAlertView from "../form/job-alert-form.hook";

export default function JobAlertWarningSection({
	availabilityIsConfigured,
	location,
}: Pick<ReturnType<typeof useJobAlertView>, "availabilityIsConfigured"> &
	Pick<ReturnType<typeof useJobAlertView>["form"], "location">) {
	const { notificationIsDisabled } = useNotification();
	const { t } = useTranslate("view:jobAlert.warning.");
	const hasWarning =
		!availabilityIsConfigured || notificationIsDisabled || !location;
	if (!hasWarning) return null;

	return (
		<>
			<View surface="transparent" style={styles.warningBanner}>
				<Warning
					text={t("availabilityNotConfigured")}
					visible={!availabilityIsConfigured}
				/>
				<Warning
					text={t("notificationDisabled")}
					visible={notificationIsDisabled}
				/>
				<Warning text={t("noLocation")} visible={!location} />
			</View>
		</>
	);
}
function Warning({ text, visible }: { text: string; visible: boolean }) {
	if (!visible) return null;
	return <Text style={styles.warningText}>⚠️ {text}</Text>;
}
const styles = StyleSheet.create({
	warningText: {
		fontSize: 13,
		color: "#92400E",
		lineHeight: 18,
	},
	warningBanner: {
		backgroundColor: "#FEF3C7",
		borderWidth: 1,
		borderColor: "#FDE68A",
		borderRadius: 10,
		padding: 12,
		marginTop: 12,
		marginBottom: 8,
		gap: 8,
	},
});
