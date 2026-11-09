import { router } from "expo-router";
import { ChevronLeft, FileText } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
	Pressable,
	ScrollView,
	StyleSheet,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "@tanstack/react-form";
import BottomStickyContainer from "@/components/bottom-sticky-container";
import FormField from "@/components/form-field";
import MapLocationSelectSection from "@/components/map-location-select-section";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import usePlatform from "@/hooks/platform.hook";
import { useTheme } from "@/hooks/contexts/theme.context";
import { useScrollFooterVisibility } from "@/hooks/scroll-visibility/scroll-footer-visibility.hook";
import useTranslate from "@/hooks/translate.hook";
import usePlaceForm from "./place-form.hook";
import type { PlaceFormProps } from "./place-form.type";

export default function PlaceForm(props: PlaceFormProps) {
	const {
		formInstance,
		handleSubmit,
		clearError,
		t,
		isSubmiting,
		errors,
		reset,
		isDirty,
		isEdit,
		canReset } = usePlaceForm(props);
	const [footerHeight, setFooterHeight] = useState(0);
	const insets = useSafeAreaInsets();
	const { isIOS } = usePlatform();
	const { onScroll, visible, show } = useScrollFooterVisibility();
	const { isDesktop } = useResponsive();
	const { colors } = useTheme();
	const { t: tPlaces } = useTranslate("screens.places.");

	const addressValue = useSelector(
		formInstance.store,
		(s) => s.values.address,
	);

	// Becoming dirty pulls the footer back up even if it was scrolled away.
	useEffect(() => {
		if (isDirty) show();
	}, [isDirty]);

	// Nothing to save until something changed, so the footer stays out of the way.
	const footerVisible = visible && isDirty;

	return (
		<View style={styles.container}>
			<ScrollView
				keyboardShouldPersistTaps="handled"
				onScroll={onScroll}
				scrollEventThrottle={16}
				contentContainerStyle={[
					styles.scrollContent,
					// iOS gets the stack header from the places layout; Android has to clear the status bar itself.
					{
						paddingBottom: (footerVisible ? footerHeight : 16) + insets.bottom,
						paddingTop: isDesktop ? 16 : 16 + (isIOS ? 0 : insets.top) },
				]}
			>
				<View style={[styles.innerWrap, isDesktop && styles.desktopWrap]}>
					{isDesktop && (
						<View surface="transparent" style={styles.desktopTopBar}>
							<Pressable
								onPress={() =>
									router.canGoBack()
										? router.back()
										: router.replace("/employer/places")
								}
								accessibilityRole="button"
								accessibilityLabel={t("common:back", {
									defaultValue: "Quay lại" })}
								style={styles.backBtn}
							>
								<ChevronLeft size={24} color={colors.primary} />
							</Pressable>
							<Text
								style={[styles.desktopTopBarTitle, { color: colors.text }]}
							>
								{isEdit
									? tPlaces("editPlace", { defaultValue: "Sửa địa điểm" })
									: tPlaces("addPlace", { defaultValue: "Thêm địa điểm" })}
							</Text>
						</View>
					)}

					{props.children}

					{/* Place Information */}
					<Section title={t("title")} Icon={FileText}>
					<formInstance.Field
						name="name"
						children={(field) => (
							<FormField label={t("name.label")}>
								<Input
									value={field.state.value ?? ""}
									onChangeText={field.handleChange}
									placeholder={t("name.placeholder")}
								/>
							</FormField>
						)}
					/>

					<formInstance.Field
						name="address"
						children={(field) => (
							<FormField
								label={t("address.label")}
								required
								errorMessage={errors.address}
							>
								<Input
									value={field.state.value ?? ""}
									onChangeText={(text) => {
										field.handleChange(text);
										clearError("address");
									}}
									placeholder={t("address.placeholder")}
								/>
							</FormField>
						)}
					/>
				</Section>

				{/* Location Section */}
				<formInstance.Field
					name="location"
					children={(field) => (
						<>
							<MapLocationSelectSection
								required
								location={field.state.value}
								// What was typed in the address field, ready in the map's search.
								searchQuery={addressValue}
								onSelect={(location) => {
									field.handleChange(location);
									clearError("location");
								}}
							/>
							{errors.location && (
								<Text variant="error">{errors.location}</Text>
							)}
						</>
					)}
				/>
				</View>
			</ScrollView>
			<BottomStickyContainer
				onHeightChange={setFooterHeight}
				visible={footerVisible}
				handlePadding={false}
				liftWithKeyboard={false}
			>
				<View
					surface="transparent"
					style={[styles.buttonRow, isDesktop && styles.desktopWrap]}
				>
					<Button
						onPress={() => (canReset ? reset() : router.back())}
						variant="outline"
						style={styles.actionBtn}
					>
						{canReset ? t("common:reset") : t("common:back")}
					</Button>
					<Button
						onPress={() => handleSubmit()}
						loading={isSubmiting}
						style={styles.actionBtn}
					>
						{isEdit ? t("common:save") : t("common:create")}
					</Button>
				</View>
			</BottomStickyContainer>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1 },
	scrollContent: {
		padding: 16,
		gap: 24 },
	innerWrap: {
		width: "100%",
		gap: 24 },
	desktopWrap: {
		maxWidth: 760,
		width: "100%",
		alignSelf: "center" },
	desktopTopBar: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingBottom: 4 },
	desktopTopBarTitle: {
		fontSize: 20,
		fontWeight: "700" },
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center" },
	buttonRow: {
		flexDirection: "row",
		gap: 12,
		width: "100%" },
	actionBtn: {
		flex: 1 } });
