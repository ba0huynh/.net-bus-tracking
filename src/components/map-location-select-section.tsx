import { Compass, MapPin } from "lucide-react-native";
import { useState } from "react";
import {
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import { Marker } from "./MapMarker";
import MapSelectScreen from "./screens/MapSelect";
import Section from "./section";
import { Map } from "./ui/map";
import Text from "./ui/text";
import View from "./ui/view";

export default function MapLocationSelectSection({
	location,
	onSelect,
	required = false,
	searchQuery }: {
	location?: { latitude: number; longitude: number };
	onSelect: (location: { latitude: number; longitude: number }) => void;
	/** Marks the section title with an asterisk. */
	required?: boolean;
	/** An address to start the map's search box with — see `MapSelectScreen`. */
	searchQuery?: string;
}) {
	const [showMapScreen, setShowMapScreen] = useState(false);
	const { colors } = useTheme();
	const { t } = useTranslate("comp:mapLocationSelectSection.");
	const { isDesktop } = useResponsive();

	return (
		<Section title={t("title")} Icon={MapPin} required={required}>
			{location ? (
				<View
					style={[
						styles.mapContainer,
						isDesktop && { height: Math.round(160 * 1.75) },
					]}
				>
					<Map
						camera={{
							centerCoordinate: location,
							zoomLevel: 15 }}
						markers={[{ coordinate: location, children: <Marker /> }]}
					/>
				</View>
			) : (
				<Text variant="muted" style={styles.noLocationText}>
					{t("noLocationSelected")}
				</Text>
			)}

			<TouchableOpacity
				onPress={() => setShowMapScreen(true)}
				style={[
					styles.selectBtn,
					{
						borderColor: colors.border,
						backgroundColor: colors.background },
				]}
				activeOpacity={0.7}
			>
				<Compass size={16} color={colors.text} />
				<Text style={[styles.selectBtnLabel, { color: colors.text }]}>
					{location ? t("common:change") : t("common:select")}
				</Text>
			</TouchableOpacity>
			<MapSelectScreen
				visible={showMapScreen}
				initialLocation={location}
				initialQuery={searchQuery}
				onCancel={() => setShowMapScreen(false)}
				onConfirm={(c) => {
					onSelect(c);
					setShowMapScreen(false);
				}}
			/>
		</Section>
	);
}

const styles = StyleSheet.create({
	mapContainer: {
		height: 160,
		borderRadius: 10,
		overflow: "hidden" },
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
		fontWeight: "600" } });
