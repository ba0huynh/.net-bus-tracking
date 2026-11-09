import Slider from "@react-native-community/slider";
import { useQueryClient } from "@tanstack/react-query";
import { router, Stack } from "expo-router";
import { Bell, BellOff, Calendar } from "lucide-react-native";
import { useState } from "react";
import {
	ActivityIndicator,
	Platform,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	useWindowDimensions,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BottomStickyContainer from "@/components/bottom-sticky-container";
import CategorySelectSection from "@/components/category-select-section";
import FormField from "@/components/form-field";
import MapLocationSelectSection from "@/components/map-location-select-section";
import { ConfirmModal } from "@/components/modals/Confirm";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { scheduleKeys } from "@/features/availability/schedule.keys";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import JobAlertWarningSection from "../components/job-alert-warning-section";
import { jobAlertKeys } from "../job-alert.keys";
import type { JobAlertFormProps } from "../job-alert.type";
import useJobAlertForm from "./job-alert-form.hook";

export default function JobAlertForm(props: JobAlertFormProps) {
	const {
		form,
		formInstance,
		handleChange,
		handleSubmit,
		t,
		isDirty,
		availabilityIsConfigured,
		isSaving,
		reset,
		hasAlert,
		removeAlert,
		isRemoving,
	} = useJobAlertForm(props);
	const [isRemoveConfirmVisible, setIsRemoveConfirmVisible] = useState(false);
	const [footerHeight, setFooterHeight] = useState(0);
	const insets = useSafeAreaInsets();
	// Only once there is something to save; scrolling does not hide it.
	const footerVisible = isDirty;
	const { colors } = useTheme();
	const { width, isDesktop } = useResponsive();

	/**
	 * Reads the alert and the schedules again. An alert that changed elsewhere
	 * (another device, support) refills the form — the pull asked for exactly
	 * that; one that did not leaves what is being typed alone.
	 */
	const queryClient = useQueryClient();
	const [isRefreshing, setIsRefreshing] = useState(false);
	const handleRefresh = async () => {
		setIsRefreshing(true);
		try {
			await Promise.all([
				queryClient.refetchQueries({ queryKey: jobAlertKeys.detail }),
				queryClient.refetchQueries({ queryKey: scheduleKeys.list }),
			]);
		} finally {
			setIsRefreshing(false);
		}
	};

	return (
		<View style={styles.container}>
			{/* The title in the stack header, on the right opposite the back arrow —
        as on the other pages — rather than a band of the form. */}
			<Stack.Screen
				options={{
					headerShown: !isDesktop,
					headerTitle: "",
					headerRight: isDesktop
						? undefined
						: () => (
								<View
									surface="transparent"
									style={[styles.headerBlock, { maxWidth: width - 80 }]}
								>
									<Text variant="subheading" style={styles.title} numberOfLines={1}>
										{t("title")}
									</Text>
									<Text variant="muted" style={styles.subtitle} numberOfLines={1}>
										{t("subtitle")}
									</Text>
								</View>
						  ),
				}}
			/>
			<ScrollView
				/**
				 * iOS manages the keyboard inset itself, in step with the keyboard's
				 * own animation, and scrolls the focused field against that adjusted
				 * inset.
				 *
				 * This replaced padding the container by an animated keyboard height:
				 * that padding arrived over a timing animation, so the field was
				 * scrolled into view against the frame as it was *before* the shrink —
				 * which is why it landed barely clear of the keyboard, a beat late.
				 * Android needs nothing here; it pans the window (see
				 * `softwareKeyboardLayoutMode` in app.config.ts).
				 */
				automaticallyAdjustKeyboardInsets
				// So a tap on the footer's Save lands while the keyboard is still up,
				// instead of being eaten by the dismiss.
				keyboardShouldPersistTaps="handled"
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
						colors={[colors.primary]}
					/>
				}
				contentContainerStyle={[
					styles.scrollContent,
					isDesktop && styles.desktopScrollContent,
					{
						paddingBottom: (footerVisible ? footerHeight : 16) + insets.bottom,
					},
				]}
			>
				{isDesktop && (
					<View surface="transparent" style={styles.desktopHeaderBlock}>
						<Text variant="heading" style={styles.desktopTitle}>
							{t("title")}
						</Text>
						<Text variant="muted" style={styles.desktopSubtitle}>
							{t("subtitle")}
						</Text>
					</View>
				)}
				<View
					surface="background"
					style={[styles.alwaysAvailableRow, { borderColor: colors.border }]}
				>
					<View surface="transparent" style={{ flex: 1 }}>
						<Text variant="subheading" style={{ fontSize: 16 }}>
							{t("alwaysAvailable.title")}
						</Text>
						<Text variant="muted" style={styles.hint}>
							{t("alwaysAvailable.description")}
						</Text>
					</View>
					<Switch
						checked={form.alwaysAvailable}
						onCheckedChange={(v) => handleChange("alwaysAvailable", v)}
					/>
				</View>

				{/* Shown whenever the alert leans on the availability calendar — i.e.
            whenever "always available" is off. It used to hang off
            `availabilityIsConfigured`, which is true as soon as a schedule
            exists, so the one state that most needs the link (matching on a
            calendar the user has already filled in) was the state that hid it,
            and the "edit" half of the styling below could never render. */}
				{!form.alwaysAvailable && (
					<Pressable
						onPress={() => router.push("/availability")}
						style={({ pressed }) => [
							styles.availabilityCta,
							{
								backgroundColor: availabilityIsConfigured
									? colors.primaryMuted
									: "#FEF2F2",
								borderColor: availabilityIsConfigured
									? colors.primarySubtle
									: "#FECACA",
							},
							pressed && styles.buttonPressed,
						]}
					>
						<Calendar
							size={16}
							color={availabilityIsConfigured ? colors.primary : colors.danger}
						/>
						<Text
							style={[
								styles.availabilityCtaText,
								{
									color: availabilityIsConfigured
										? colors.primary
										: colors.danger,
								},
							]}
						>
							{availabilityIsConfigured
								? t("availability.manage")
								: t("availability.add")}
						</Text>
					</Pressable>
				)}

				<JobAlertWarningSection
					availabilityIsConfigured={availabilityIsConfigured}
					location={form.location}
				/>

				<MapLocationSelectSection
					onSelect={(l) => handleChange("location", l)}
					location={form.location ?? undefined}
				/>
				<FormField label={t("radius.label", { radius: form.radius })}>
					<View style={{ paddingVertical: 8, paddingHorizontal: 4 }}>
						<Slider
							value={form.radius}
							onValueChange={(v) => handleChange("radius", v)}
							minimumValue={1}
							maximumValue={30}
							step={1}
							minimumTrackTintColor={colors.primary}
							maximumTrackTintColor={colors.border}
							thumbTintColor={colors.primary}
						/>
					</View>
				</FormField>

				{/* Alert Settings */}
				<Section title={t("minimumPayment.title")} Icon={Bell}>
					<formInstance.Field
						name="minimumPaymentAmount"
						children={(field) => (
							<FormField label={t("minimumPayment.amount.label")}>
								<Input
									value={field.state.value?.toString() || undefined}
									placeholder={t("minimumPayment.amount.placeholder")}
									keyboardType="numeric"
									onChangeText={(text) =>
										field.handleChange(text ? Number(text) : undefined)
									}
								/>
							</FormField>
						)}
					/>
					<formInstance.Field
						name="minimumPaymentHourly"
						children={(field) => (
							<FormField label={t("minimumPayment.hourly.label")}>
								<Input
									value={field.state.value?.toString() || undefined}
									placeholder={t("minimumPayment.hourly.placeholder")}
									keyboardType="numeric"
									onChangeText={(text) =>
										field.handleChange(text ? Number(text) : undefined)
									}
								/>
							</FormField>
						)}
					/>
				</Section>

				{/* Categories Section */}
				<CategorySelectSection
					onSelect={(c) => handleChange("categories", c)}
					selectedCategories={form.categories}
				/>

				{/* Turning new-job notifications off for good — only once there is
            an alert to remove. */}
				{hasAlert && (
					<Pressable
						onPress={() => setIsRemoveConfirmVisible(true)}
						disabled={isRemoving}
						accessibilityRole="button"
						style={({ pressed }) => [
							styles.removeBtn,
							{ borderColor: colors.danger + "55" },
							pressed && styles.buttonPressed,
						]}
					>
						{isRemoving ? (
							<ActivityIndicator size="small" color={colors.danger} />
						) : (
							<BellOff size={16} color={colors.danger} />
						)}
						<Text style={[styles.removeBtnText, { color: colors.danger }]}>
							{t("remove.button")}
						</Text>
					</Pressable>
				)}
			</ScrollView>

			<ConfirmModal
				visible={isRemoveConfirmVisible}
				variant="destructive"
				title={t("remove.confirmTitle")}
				description={t("remove.confirmBody")}
				confirmLabel={t("remove.confirmButton")}
				cancelLabel={t("common:cancel")}
				onConfirm={() => {
					setIsRemoveConfirmVisible(false);
					removeAlert();
				}}
				onCancel={() => setIsRemoveConfirmVisible(false)}
			/>

			<BottomStickyContainer
				handlePadding={false}
				visible={footerVisible}
				liftWithKeyboard={false}
				onHeightChange={setFooterHeight}
			>
				<View surface="transparent" style={styles.buttonRow}>
					<Button onPress={reset} variant="outline" style={styles.actionBtn}>
						{t("common:reset")}
					</Button>
					<Button
						onPress={() => handleSubmit()}
						loading={isSaving}
						style={styles.actionBtn}
					>
						{t("common:save")}
					</Button>
				</View>
			</BottomStickyContainer>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	scrollContent: { padding: 16, gap: 24 },
	desktopScrollContent: { width: "100%", maxWidth: 720, alignSelf: "center" },
	desktopHeaderBlock: { gap: 4, paddingVertical: 8 },
	desktopTitle: { fontSize: 22, fontWeight: "700" },
	desktopSubtitle: { fontSize: 14 },
	buttonRow: { flexDirection: "row", gap: 12, width: "100%" },
	actionBtn: { flex: 1 },
	headerBlock: {
		alignItems: "flex-end",
		gap: 1,
		// The web header puts it flush against the window edge otherwise.
		paddingRight: Platform.OS === "web" ? 12 : 0,
	},
	title: { fontSize: 16 },
	subtitle: { fontSize: 12 },
	alwaysAvailableRow: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 12,
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	hint: {
		fontSize: 13,
		marginTop: 8,
		paddingLeft: 4,
	},
	availabilityCta: {
		borderRadius: 12,
		borderWidth: 1,
		paddingHorizontal: 12,
		paddingVertical: 10,
		justifyContent: "center",
		alignItems: "center",
		flexDirection: "row",
		gap: 8,
	},
	availabilityCtaText: {
		fontSize: 13,
		fontWeight: "700",
		textAlign: "center",
		lineHeight: 16,
	},
	buttonPressed: { opacity: 0.7 },
	removeBtn: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		borderWidth: 1,
		borderRadius: 12,
		paddingVertical: 12,
	},
	removeBtnText: { fontSize: 14, fontWeight: "700" },
});
