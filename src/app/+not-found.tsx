import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import Screen from "@/components/layout/screen";
import { EmptyState } from "@/components/query-state";
import Button from "@/components/ui/button";

export default function NotFound() {
	const { t } = useTranslation();
	return (
		<Screen title={t("errors.notFound")} back scroll={false}>
			<EmptyState
				title={t("errors.notFoundHint")}
				action={
					<Button
						label={t("common.home")}
						onPress={() => router.replace("/")}
					/>
				}
			/>
		</Screen>
	);
}
