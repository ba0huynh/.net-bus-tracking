import { Ionicons } from "@expo/vector-icons";
import {
	ChevronDown,
	ChevronUp,
	ExternalLink,
	MapPin,
	Plus,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Platform, StyleSheet, TouchableOpacity } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { Map as MapLibre } from "@/components/ui/map";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import JobPlacesModal from "@/features/job-search/components/JobPlacesModal";
import { useTheme } from "@/hooks/contexts/theme.context";
import { getPlaceDisplayName, isValidPlaceName } from "@/services/Place";
import type { JobDetailWorkerType } from "../../../features/job/types/job-detail-worker.type";

type SinglePlace = NonNullable<
	Extract<JobDetailWorkerType["place"], { address: string }>
>;

export function LocationCard({
	fullPlace,
}: {
	fullPlace?: JobDetailWorkerType["place"];
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const [isExpanded, setIsExpanded] = useState(false);
	const [selectedIndex, setSelectedIndex] = useState(0);
	const { isDesktop } = useResponsive();

	const placesList: SinglePlace[] = (
		Array.isArray(fullPlace) ? fullPlace : fullPlace ? [fullPlace] : []
	)
		.filter((p): p is SinglePlace =>
			Boolean(p && (isValidPlaceName(p.name) || p.address?.trim())),
		)
		.sort(
			(a, b) =>
				(isValidPlaceName(b.name) ? 1 : 0) - (isValidPlaceName(a.name) ? 1 : 0),
		);

	const activePlace = placesList[selectedIndex] ?? placesList[0];

	const openPlaceInMaps = (place?: SinglePlace) => {
		const target = place ?? activePlace;
		if (!target) return;
		const { latitude, longitude } = target.location;
		const url = Platform.select({
			ios: `maps:0,0?q=${latitude},${longitude}`,
			android: `geo:0,0?q=${latitude},${longitude}`,
			default: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
		});
		if (url) Linking.openURL(url);
	};

	if (activePlace) {
		const markers = placesList.map((p, idx) => ({
			coordinate: {
				latitude: p.location.latitude,
				longitude: p.location.longitude,
			},
			// The hover label on the web map; a nameless place shows its address once.
			title: getPlaceDisplayName(p),
			description: isValidPlaceName(p.name)
				? (p.address ?? undefined)
				: undefined,
			children: (
				<View surface="transparent" style={styles.markerContainer}>
					<Ionicons
						name="location"
						color={idx === selectedIndex ? colors.primary : "#64748b"}
						size={idx === selectedIndex ? 28 : 22}
					/>
				</View>
			),
		}));

		const hasValidName = isValidPlaceName(activePlace.name);
		const primaryTitle = getPlaceDisplayName(activePlace);
		const hasMultiple = placesList.length > 1;
		const extraCount = placesList.length - 1;

		return (
			<View surface="transparent" style={styles.container}>
				<View
					surface="transparent"
					style={[
						styles.mapImage,
						isDesktop && { height: Math.round(160 * 1.75) },
					]}
				>
					<MapLibre
						markers={markers}
						camera={{
							zoomLevel: 13,
							centerCoordinate: {
								latitude: activePlace.location.latitude,
								longitude: activePlace.location.longitude,
							},
						}}
						locked={false}
					/>
				</View>
				<View surface="transparent" style={styles.locationDetails}>
					<TouchableOpacity
						activeOpacity={0.7}
						onPress={() => openPlaceInMaps(activePlace)}
						style={styles.locationRow}
						accessibilityRole="link"
						accessibilityLabel={t("screens.jobDetail.viewOnMaps")}
					>
						<View
							surface="transparent"
							style={[
								styles.locationIcon,
								{ backgroundColor: colors.primarySubtle },
							]}
						>
							<MapPin size={18} color={colors.primary} />
						</View>
						<View surface="transparent" style={styles.locationText}>
							<View surface="transparent" style={styles.locationTitleRow}>
								<Text
									style={[styles.locationName, { color: colors.text }]}
									numberOfLines={1}
								>
									{primaryTitle}
								</Text>
								{hasMultiple && (
									<TouchableOpacity
										activeOpacity={0.7}
										onPress={(event) => {
											event.stopPropagation();
											setIsExpanded((prev) => !prev);
										}}
										style={[
											styles.morePlacesBadge,
											{
												backgroundColor: colors.primary + "18",
												borderColor: colors.primary + "35",
											},
										]}
									>
										<Plus size={11} color={colors.primary} />
										<Text
											style={[
												styles.morePlacesBadgeText,
												{ color: colors.primary },
											]}
										>
											{extraCount}{" "}
											{t("screens.jobDetail.placesUnit", {
												defaultValue: "địa điểm",
											})}
										</Text>
										{isExpanded ? (
											<ChevronUp size={13} color={colors.primary} />
										) : (
											<ChevronDown size={13} color={colors.primary} />
										)}
									</TouchableOpacity>
								)}
							</View>
							{hasValidName && activePlace.address ? (
								<Text variant="muted" style={styles.address}>
									{activePlace.address}
								</Text>
							) : null}
						</View>
						<View
							surface="transparent"
							style={[
								styles.mapButton,
								{ backgroundColor: `${colors.primary}12` },
							]}
						>
							<ExternalLink size={15} color={colors.primary} />
						</View>
					</TouchableOpacity>

					{hasMultiple && isExpanded && (
						<JobPlacesModal
							visible={isExpanded}
							onClose={() => setIsExpanded(false)}
							places={placesList}
							selectedIndex={selectedIndex}
							onSelectPlace={(idx) => setSelectedIndex(idx)}
						/>
					)}
				</View>
			</View>
		);
	}

	return (
		<View surface="transparent" style={styles.container}>
			<Text>{t("screens.jobDetail.noLocation")}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		gap: 12,
	},
	mapImage: {
		width: "100%",
		height: 160,
		borderRadius: 12,
		overflow: "hidden",
	},
	markerContainer: {
		alignItems: "center",
		justifyContent: "center",
	},
	locationDetails: {
		gap: 12,
	},
	locationRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	locationIcon: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
	},
	locationText: {
		flex: 1,
		gap: 2,
	},
	mapButton: {
		width: 28,
		height: 28,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
	},
	locationTitleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		flexWrap: "wrap",
	},
	locationName: {
		fontSize: 16,
		fontWeight: "700",
		flexShrink: 1,
	},
	morePlacesBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 3,
		paddingHorizontal: 7,
		paddingVertical: 2,
		borderRadius: 10,
		borderWidth: 1,
	},
	morePlacesBadgeText: {
		fontSize: 12,
		fontWeight: "600",
	},
	address: {
		fontSize: 13,
	},
});
