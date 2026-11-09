import { Calendar, CalendarOff } from "lucide-react-native";
import {
	ScrollView,
	StyleSheet,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
	type FrequencyType,
	FrequencyTypes } from "@/common/types/recurence.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import BottomStickyContainer from "../bottom-sticky-container";
import FormField from "../form-field";
import Section from "../section";
import { Button } from "../ui/button";
import Dropdown from "../ui/dropdown";
import { Input } from "../ui/input";
import View from "../ui/view";
import useRecurrenceForm from "./recurrence-form.hook";
import type { RecurrenceFormProps } from "./recurrence-form.type";
import RecurrenceFormEndSelectSection from "./recurrence-form-end-select-section";
import RecurrenceFormWeekSelect from "./recurrence-form-week-select";

export default function RecurrenceForm(props: RecurrenceFormProps) {
	const { form, handleChange, handleSubmit, handleChangeEnd, handleBack } =
		useRecurrenceForm(props);
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { t } = useTranslate("comp:recurrenceForm.");
	const { isWide } = useResponsive();

	const frequencyOptions = Object.values(FrequencyTypes).map((type) => ({
		value: type,
		label: t(`frequency.${type}`) }));

	return (
		<View surface="background" style={styles.container}>
			<ScrollView
				style={styles.scrollView}
				contentContainerStyle={[
					styles.scrollContent,
					{ paddingBottom: insets.bottom + 96 },
				]}
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={true}
			>
				<View
					surface="transparent"
					style={[styles.contentWrap, isWide && styles.contentWrapWide]}
				>
					<Section title={t("label")} Icon={Calendar}>
						<View
							surface="background"
							style={[styles.card, { borderColor: colors.border }]}
						>
							<FormField label={t("frequency.label")}>
								<Dropdown
									onValueChange={(v) =>
										handleChange("frequency", v as FrequencyType)
									}
									options={frequencyOptions}
									value={form.frequency}
								/>
							</FormField>

							<FormField label={t("interval.label")}>
								<Input
									keyboardType="numeric"
									value={form.interval.toString()}
									onChangeText={(v) =>
										handleChange("interval", v ? Number(v) : 1)
									}
								/>
							</FormField>

							{form.frequency === FrequencyTypes.Weekly && (
								<RecurrenceFormWeekSelect
									selectedDays={form.byDay}
									onChange={(days) => handleChange("byDay", days)}
								/>
							)}

							<RecurrenceFormEndSelectSection
								onChange={handleChangeEnd}
								end={form.end}
							/>
						</View>

						{props.defaultRecurrence && props.onExcludeFromRecurrence && (
							<Button
								variant="outline"
								onPress={props.onExcludeFromRecurrence}
								icon={<CalendarOff size={16} color={colors.danger} />}
								style={[styles.excludeBtn, { borderColor: colors.danger }]}
								textStyle={{ color: colors.danger }}
							>
								{t("excludeShift")}
							</Button>
						)}
					</Section>
				</View>
			</ScrollView>

			<BottomStickyContainer visible={true}>
				<View
					surface="transparent"
					style={[
						styles.footerActions,
						isWide && styles.footerActionsWide,
					]}
				>
					<Button onPress={handleBack} style={{ flex: 1 }} variant="outline">
						{t("common:back")}
					</Button>
					<Button onPress={handleSubmit} style={{ flex: 1 }}>
						{t("common:save")}
					</Button>
				</View>
			</BottomStickyContainer>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	scrollView: { flex: 1 },
	scrollContent: {
		padding: 16 },
	contentWrap: {
		width: "100%" },
	contentWrapWide: {
		maxWidth: 720,
		alignSelf: "center" },
	card: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 16,
		gap: 16 },
	excludeBtn: {
		marginTop: 12 },
	footerActions: {
		gap: 16,
		flexDirection: "row",
		justifyContent: "flex-end",
		width: "100%" },
	footerActionsWide: {
		maxWidth: 720,
		alignSelf: "center" } });
