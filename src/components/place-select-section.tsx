import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { Check, Compass, MapPin, Plus, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import {
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { usePlaces } from "@/features/place/place.query";
import type { PlaceItemType } from "@/features/place/place.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { Marker } from "./MapMarker";
import Section from "./section";
import { Button } from "./ui/button";
import { Map } from "./ui/map";
import ModalUI from "./ui/modal";
import Text from "./ui/text";
import View from "./ui/view";

export default function PlaceSelectSection({
	onSelect,
	onSelectPlaces,
	selectedInit,
	selectedIds: selectedIdsProp }: {
	selectedInit?: string | null;
	selectedIds?: string[];
	onSelect?: (place: PlaceItemType) => void;
	onSelectPlaces?: (places: PlaceItemType[]) => void;
}) {
	const {
		state: { isLoading: isLoadingAuth },
		token } = useAuth();
	const list = usePlaces();
	const places = list.data ?? [];
	const isLoading =
		isLoadingAuth || (!!token && list.data === undefined && !list.isError);

	const selectedIds = useMemo(() => {
		if (selectedIdsProp !== undefined) return selectedIdsProp;
		if (selectedInit) return [selectedInit];
		return [];
	}, [selectedIdsProp, selectedInit]);

	const selectedPlaces = useMemo(() => {
		return places.filter((place) => selectedIds.includes(place.id));
	}, [places, selectedIds]);

	const [showSelection, setShowSelection] = useState(false);
	const { colors, isDark } = useTheme();
	const { t } = useTranslate("comp:placeSelectSection.");
	const { isDesktop } = useResponsive();

	const handleTogglePlace = (place: PlaceItemType) => {
		const isSelected = selectedIds.includes(place.id);
		const nextPlaces = isSelected
			? selectedPlaces.filter((p) => p.id !== place.id)
			: [...selectedPlaces, place];

		if (onSelectPlaces) {
			onSelectPlaces(nextPlaces);
		} else if (onSelect) {
			if (!isSelected) {
				onSelect(place);
			}
		}
	};


	const primaryPlace = selectedPlaces[0];

	return (
		<Section title={t("title")} Icon={MapPin}>
			<View
				surface="background"
				style={[styles.card, { borderColor: colors.border }]}
			>
				{selectedPlaces.length > 0 && primaryPlace ? (
					<View style={[styles.mapContainer, isDesktop && styles.mapContainerDesktop]}>
						<Map
							camera={{
								centerCoordinate: primaryPlace.location,
								zoomLevel: selectedPlaces.length > 1 ? 12 : 15 }}
							markers={selectedPlaces.map((p) => ({
								coordinate: p.location,
								children: <Marker /> }))}
						/>
					</View>
				) : (
					<Text variant="muted" style={styles.noLocationText}>
						{t("noLocationSelected")}
					</Text>
				)}

				<View
					surface="transparent"
					style={{ flexDirection: "row", gap: 8, marginTop: 4 }}
				>
					<TouchableOpacity
						onPress={() => setShowSelection(true)}
						style={[
							styles.selectBtn,
							{
								flex: 1,
								borderColor: colors.border,
								backgroundColor: colors.background },
						]}
						activeOpacity={0.7}
						disabled={isLoading}
					>
						<Compass size={16} color={colors.text} />
						<Text style={[styles.selectBtnLabel, { color: colors.text }]}>
							{isLoading
								? t("common:loading")
								: selectedPlaces.length > 0
									? `${t("common:change")} (${selectedPlaces.length})`
									: t("common:select")}
						</Text>
					</TouchableOpacity>
					<Button
						icon={<Plus color={"#fff"} size={16} />}
						variant="default"
						onPress={() => router.push("/places/new")}
					/>
				</View>

				<ModalUI visible={showSelection} onVisibleChange={setShowSelection}>
					<View style={styles.modalContainer}>
						<View style={styles.modalHeader}>
							<View
								surface="transparent"
								style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
							>
								<Text style={[styles.modalTitle, { color: colors.text }]}>
									{t("title")}
								</Text>
								{selectedIds.length > 0 && (
									<View
										surface="transparent"
										style={[
											styles.countBadge,
											{ backgroundColor: colors.primarySubtle },
										]}
									>
										<Text
											style={[styles.countBadgeText, { color: colors.primary }]}
										>
											{selectedIds.length}
										</Text>
									</View>
								)}
							</View>
							<TouchableOpacity
								onPress={() => setShowSelection(false)}
								style={styles.closeBtn}
							>
								<X size={20} color={colors.text} />
							</TouchableOpacity>
						</View>

						{isLoading ? (
							<Text style={styles.loadingText}>{t("common:loading")}</Text>
						) : (
							<FlashList
								data={places}
								ListEmptyComponent={
									<Text style={styles.noLocationText}>
										{t("noLocationCreated")}
									</Text>
								}
								renderItem={({ item }) => {
									const isSelected = selectedIds.includes(item.id);
									return (
										<TouchableOpacity
											onPress={() => handleTogglePlace(item)}
											style={[
												styles.listItem,
												{
													borderBottomColor: colors.border,
													backgroundColor: isSelected
														? isDark
															? colors.surface
															: "#f0fdf4"
														: "transparent" },
											]}
											activeOpacity={0.7}
										>
											<MapPin
												size={18}
												color={
													isSelected
														? isDark
															? colors.primary
															: "#16a34a"
														: colors.textMuted
												}
												style={styles.listItemIcon}
											/>
											<View surface="transparent" style={styles.listItemText}>
												{item.name && (
													<Text
														style={[
															styles.listItemName,
															{
																color: isSelected
																	? colors.primary
																	: colors.text },
														]}
													>
														{item.name}
													</Text>
												)}
												<Text variant="muted" style={styles.listItemAddress}>
													{item.address}
												</Text>
											</View>
											<View
												surface="transparent"
												style={[
													styles.checkbox,
													isSelected
														? {
																backgroundColor: colors.primary,
																borderColor: colors.primary }
														: { borderColor: colors.border },
												]}
											>
												{isSelected && <Check size={14} color="#fff" />}
											</View>
										</TouchableOpacity>
									);
								}}
							/>
						)}

						<View surface="transparent" style={styles.modalFooter}>
							<Button
								variant="default"
								style={{ width: "100%" }}
								onPress={() => setShowSelection(false)}
							>
								<Text style={{ color: "#fff", fontWeight: "700" }}>
									{`Xong (${selectedIds.length} đã chọn)`}
								</Text>
							</Button>
						</View>
					</View>
				</ModalUI>
			</View>
		</Section>
	);
}

const styles = StyleSheet.create({
	card: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 16,
		gap: 12 },
	mapContainer: {
		height: 180,
		borderRadius: 10,
		overflow: "hidden",
		marginTop: 4 },
	mapContainerDesktop: {
		height: 270 },
	noLocationText: {
		fontSize: 13,
		fontStyle: "italic",
		paddingVertical: 8 },
	selectBtn: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		borderWidth: 1,
		borderRadius: 10,
		paddingVertical: 12 },
	selectBtnLabel: {
		fontSize: 14,
		fontWeight: "600" },
	modalContainer: {
		flex: 1,
		margin: 16,
		maxHeight: 520 },
	modalHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 12,
		paddingBottom: 12,
		borderBottomWidth: 1,
		borderBottomColor: "rgba(0,0,0,0.05)" },
	modalTitle: {
		fontSize: 18,
		fontWeight: "700" },
	countBadge: {
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 999 },
	countBadgeText: {
		fontSize: 12,
		fontWeight: "700" },
	closeBtn: {
		padding: 4 },
	loadingText: {
		textAlign: "center",
		paddingVertical: 20,
		fontSize: 14 },
	listItem: {
		flexDirection: "row",
		alignItems: "center",
		paddingVertical: 12,
		paddingHorizontal: 8,
		borderBottomWidth: 1,
		borderRadius: 8,
		gap: 12 },
	listItemIcon: {
		marginTop: 2 },
	listItemText: {
		flex: 1,
		gap: 2 },
	listItemName: {
		fontSize: 14,
		fontWeight: "600" },
	listItemAddress: {
		fontSize: 12 },
	checkbox: {
		width: 22,
		height: 22,
		borderRadius: 6,
		borderWidth: 1.5,
		alignItems: "center",
		justifyContent: "center" },
	modalFooter: {
		marginTop: 12,
		paddingTop: 8,
		borderTopWidth: StyleSheet.hairlineWidth,
		borderTopColor: "rgba(0,0,0,0.08)" } });
