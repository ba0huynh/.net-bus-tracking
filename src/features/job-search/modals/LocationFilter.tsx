import Slider from "@react-native-community/slider";
import { Check, Map as MapIcon, MapPin, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ScrollView,
	StyleSheet,
	TextInput,
	TouchableOpacity,
} from "react-native";
import { addressTitle } from "@/common/functions/address-label";
import BottomSheet from "@/components/bottom-sheet";
import { useTheme } from "@/hooks/contexts/theme.context";
import AutoCompleteAddressInput from "../../../components/AutoCompleteAddressInput";
import MapSelectScreen from "../../../components/screens/MapSelect";
import { Map } from "../../../components/ui/map";
import Text from "../../../components/ui/text";
import View from "../../../components/ui/view";

interface LocationFilterModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	onLocationSelect: (
		location: {
			latitude: number;
			longitude: number;
			radius: number;
		} | null,
	) => void;
	initialLocation: {
		latitude: number;
		longitude: number;
		radius: number;
	} | null;
}

const LocationFilterModal = ({
	visible,
	onVisibleChange,
	initialLocation,
	onLocationSelect,
}: LocationFilterModalProps) => {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();

	const [selectedCoord, setSelectedCoord] = useState<{
		latitude: number;
		longitude: number;
		radius: number;
	} | null>(initialLocation);
	const [addressText, setAddressText] = useState<string | null>(null);
	const [isMapSelectOpen, setIsMapSelectOpen] = useState(false);

	useEffect(() => {
		(async () => {
			if (visible) {
				setSelectedCoord(initialLocation);
				setAddressText(null);
			}
		})();
	}, [initialLocation, visible]);

	const handleMapSelect = (location: {
		latitude: number;
		longitude: number;
	}) => {
		setSelectedCoord({
			...location,
			radius: selectedCoord?.radius ?? 1000,
		});
		setAddressText(
			`${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`,
		);
		setIsMapSelectOpen(false);
	};

	const handleSave = () => {
		if (selectedCoord) {
			onLocationSelect(selectedCoord);
			onVisibleChange(false);
		}
	};

	const handleClear = () => {
		setSelectedCoord(null);
		setAddressText(null);
		onLocationSelect(null);
		onVisibleChange(false);
	};

	const radiusKm = selectedCoord
		? (selectedCoord.radius / 1000).toFixed(1)
		: "1.0";

	if (isMapSelectOpen) {
		return (
			<MapSelectScreen
				visible={isMapSelectOpen}
				initialLocation={selectedCoord}
				onCancel={() => setIsMapSelectOpen(false)}
				onConfirm={handleMapSelect}
			/>
		);
	}

	return (
		<BottomSheet visible={visible} onDismiss={() => onVisibleChange(false)}>
			<ScrollView
				style={styles.scroll}
				contentContainerStyle={styles.container}
				showsVerticalScrollIndicator={false}
				keyboardShouldPersistTaps="handled"
			>
				{/* Header */}
				<View
					surface="background"
					style={[styles.header, { borderBottomColor: colors.border }]}
				>
					<View surface="surface" style={styles.headerIcon}>
						<MapPin size={20} color={colors.primary} />
					</View>
					<View surface="transparent" style={styles.headerText}>
						<Text variant="subheading" style={styles.titleOverride}>
							{t("locationFilter.title")}
						</Text>
						<Text variant="muted" style={styles.subtitleOverride}>
							{t("locationFilter.subtitle")}
						</Text>
					</View>
				</View>

				{/* Address search */}
				<View surface="transparent" style={styles.section}>
					<Text variant="caption" style={styles.sectionLabel}>
						{t("locationFilter.searchAddress")}
					</Text>
					<View surface="transparent" style={styles.searchRow}>
						<View surface="transparent" style={styles.searchInputWrapper}>
							<AutoCompleteAddressInput
								value={addressText}
								onAddressSelect={(addr) => {
									setAddressText(addressTitle(addr));
									setSelectedCoord({
										latitude: addr.latitude,
										longitude: addr.longitude,
										radius: selectedCoord?.radius ?? 1000,
									});
								}}
								onCoordinateExtract={(coord) => {
									setAddressText(
										`${coord.latitude.toFixed(5)}, ${coord.longitude.toFixed(5)}`,
									);
									setSelectedCoord({
										...coord,
										radius: selectedCoord?.radius ?? 1000,
									});
								}}
								onChangeText={setAddressText}
							/>
						</View>
						<TouchableOpacity
							style={[
								styles.mapButton,
								{
									borderColor: colors.border,
									backgroundColor: colors.surface,
								},
							]}
							onPress={() => setIsMapSelectOpen(true)}
						>
							<MapIcon size={18} color={colors.primary} />
						</TouchableOpacity>
					</View>
				</View>

				{/* Map preview */}
				{selectedCoord && (
					<View surface="transparent" style={styles.section}>
						<Text variant="caption" style={styles.sectionLabel}>
							{t("locationFilter.preview")}
						</Text>
						<View
							surface="transparent"
							style={[styles.mapWrapper, { borderColor: colors.border }]}
						>
							<Map
								camera={{
									zoomLevel: 12,
									centerCoordinate: selectedCoord,
								}}
								markers={[
									{
										coordinate: {
											latitude: selectedCoord.latitude,
											longitude: selectedCoord.longitude,
										},
									},
								]}
							/>
						</View>
					</View>
				)}

				{/* Radius */}
				{selectedCoord && (
					<View surface="transparent" style={styles.section}>
						<Text variant="caption" style={styles.sectionLabel}>
							{t("locationFilter.searchRadius")}
						</Text>
						<View surface="transparent" style={styles.radiusRow}>
							<TextInput
								style={[
									styles.radiusInput,
									{
										borderColor: colors.border,
										color: colors.text,
										backgroundColor: isDark ? colors.surface : "#ffffff",
									},
								]}
								keyboardType="numeric"
								value={String(selectedCoord.radius)}
								onChangeText={(val) => {
									const num = Number(val);
									if (!isNaN(num))
										setSelectedCoord((prev) =>
											prev ? { ...prev, radius: Math.min(num, 50000) } : null,
										);
								}}
							/>
							<Text variant="muted" style={styles.radiusUnit}>
								m
							</Text>
							<View surface="transparent" style={styles.sliderWrapper}>
								<Text variant="caption">100m</Text>
								<Slider
									style={styles.slider}
									minimumValue={100}
									maximumValue={50000}
									step={100}
									value={selectedCoord.radius}
									onValueChange={(val) =>
										setSelectedCoord((prev) =>
											prev ? { ...prev, radius: val } : null,
										)
									}
									minimumTrackTintColor={colors.primary}
									maximumTrackTintColor={colors.border}
									thumbTintColor={colors.primary}
								/>
								<Text variant="caption">50km</Text>
							</View>
						</View>
						<Text variant="muted" style={styles.radiusHint}>
							≈ {radiusKm} km radius
						</Text>
					</View>
				)}

				{/* Footer */}
				<View
					surface="background"
					style={[styles.footer, { borderTopColor: colors.border }]}
				>
					<TouchableOpacity
						style={[styles.clearButton, { borderColor: colors.danger }]}
						onPress={handleClear}
					>
						<Trash2 size={15} color={colors.danger} />
						<Text style={[styles.clearButtonText, { color: colors.danger }]}>
							{t("locationFilter.clear")}
						</Text>
					</TouchableOpacity>
					<TouchableOpacity
						style={[
							styles.saveButton,
							{ backgroundColor: colors.primary },
							!selectedCoord && { backgroundColor: colors.primaryMuted },
						]}
						onPress={handleSave}
						disabled={!selectedCoord}
					>
						<Check size={15} color="#fff" />
						<Text style={styles.saveButtonText}>
							{t("locationFilter.apply")}
						</Text>
					</TouchableOpacity>
				</View>
			</ScrollView>
		</BottomSheet>
	);
};

export default LocationFilterModal;

const styles = StyleSheet.create({
	scroll: {
		width: "100%",
		padding: 20,
	},
	container: {
		paddingBottom: 8,
		gap: 20,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingBottom: 16,
		borderBottomWidth: 1,
	},
	headerIcon: {
		width: 40,
		height: 40,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
	},
	headerText: {
		flex: 1,
	},
	titleOverride: {
		fontSize: 16,
	},
	subtitleOverride: {
		marginTop: 2,
		fontSize: 13,
	},
	section: {
		gap: 8,
	},
	sectionLabel: {
		textTransform: "uppercase",
		letterSpacing: 0.8,
		fontWeight: "600",
	},
	searchRow: {
		flexDirection: "row",
		gap: 8,
		alignItems: "flex-start",
	},
	searchInputWrapper: {
		flex: 1,
	},
	mapButton: {
		width: 48,
		height: 48,
		borderRadius: 10,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	mapWrapper: {
		height: 200,
		borderRadius: 14,
		overflow: "hidden",
		borderWidth: 1,
	},
	radiusRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	radiusInput: {
		borderWidth: 1,
		borderRadius: 8,
		paddingHorizontal: 10,
		paddingVertical: 8,
		fontSize: 14,
		width: 72,
		textAlign: "center",
	},
	radiusUnit: {
		fontSize: 14,
		fontWeight: "500",
	},
	sliderWrapper: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
	},
	slider: {
		flex: 1,
	},
	radiusHint: {
		fontSize: 12,
	},
	footer: {
		flexDirection: "row",
		gap: 12,
		paddingTop: 16,
		borderTopWidth: 1,
	},
	clearButton: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		paddingVertical: 12,
		borderRadius: 10,
		borderWidth: 1,
	},
	clearButtonText: {
		fontSize: 14,
		fontWeight: "600",
	},
	saveButton: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		paddingVertical: 12,
		borderRadius: 10,
	},
	saveButtonText: {
		fontSize: 14,
		color: "#fff",
		fontWeight: "600",
	},
});
