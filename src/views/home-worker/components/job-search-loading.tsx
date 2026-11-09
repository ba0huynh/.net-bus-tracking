import { useTranslation } from "react-i18next";
import MascotLoading from "@/components/mascot/mascot-loading";
import View from "@/components/ui/view";

/**
 * The job feed while its first search is loading: the mascot searching and a
 * line saying so.
 */
export default function JobSearchLoading() {
	const { t } = useTranslation();
	return (
		<View surface="transparent">
			<MascotLoading title={t("screens.jobSearchLoading.title")} />
		</View>
	);
}
