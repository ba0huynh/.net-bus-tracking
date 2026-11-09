import { Ionicons } from "@expo/vector-icons";
import { MapPin, MapPinOff, Plus, Trash2 } from "lucide-react-native";
import { useMemo, useState } from "react";
import {
	ActivityIndicator, 
	ScrollView,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import FormField from "@/components/form-field";
import MapSelectScreen from "@/components/screens/MapSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Map as MapLibre } from "@/components/ui/map";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { JobAiDraftPlace } from "@/features/job-ai/job-ai.type";
import { usePlaces } from "@/features/place/place.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import { PlaceServices } from "@/services/Place";

type Located = JobAiDraftPlace & {
	location: { latitude: number; longitude: number };
};

type Translate = (
	key: string,
	vars?: Record<string, string | number>,
) => string;

const hasLocation = (place: JobAiDraftPlace): place is Located =>
	!!place.location;

/**
 * The centre and zoom that show every pin, for when no place is picked. The
 * map takes a centre and a zoom, not bounds: about 280/2^zoom degrees fit
 * across it, so the zoom is the one that fits the widest spread with room to
 * spare.
 */
function overview(places: Located[]) {
	const lats = places.map((p) => p.location.latitude);
	const lngs = places.map((p) => p.location.longitude);
	const span = Math.max(
		Math.max(...lats) - Math.min(...lats),
		Math.max(...lngs) - Math.min(...lngs),
	);
	return {
		centerCoordinate: {
			latitude: (Math.max(...lats) + Math.min(...lats)) / 2,
			longitude: (Math.max(...lngs) + Math.min(...lngs)) / 2 },
		zoomLevel:
			span === 0
				? 15
				: Math.min(15, Math.max(8, Math.floor(Math.log2(280 / (span * 1.5))))) };
}

/** The address as the map search wants it: no "(Gần …)" directions or trailing dots. */
const searchable = (address: string) =>
	address
		.replace(/\([^)]*\)/g, "")
		.replace(/[\s.,]+$/, "")
		.trim() || address;

/**
 * The draft's places on a map, with the list underneath: tap a place and the
 * map goes to its pin (and its details open for editing), tap it again to see
 * them all. A place the address search could not find has no pin, so it is
 * listed but cannot be picked until its address finds one.
 *
 * A saved place is the employer's own record and is not edited here; a new one
 * can be renamed, re-addressed (the map looks the new address up again) or
 * dropped, and a saved one added from the employer's list.
 */
export default function PlacesMapList({
	places,
	t,
	onChange,
	onRemove,
	onAddSaved }: {
	places: JobAiDraftPlace[];
	t: Translate;
	onChange: (id: string, patch: Partial<JobAiDraftPlace>) => void;
	onRemove: (id: string) => void;
	onAddSaved: (place: JobAiDraftPlace) => void;
}) {
	const { colors } = useTheme();
	const { isDesktop } = useResponsive();
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [locating, setLocating] = useState<string | null>(null);
	const [addingSaved, setAddingSaved] = useState(false);
	// The new place whose pin is being picked on the full-screen map.
	const [pickingOnMap, setPickingOnMap] = useState<string | null>(null);
	const picking = places.find((p) => p.id === pickingOnMap) ?? null;

	const located = useMemo(() => places.filter(hasLocation), [places]);
	const selected = located.find((p) => p.id === selectedId) ?? null;
	const camera = selected
		? { centerCoordinate: selected.location, zoomLevel: 15 }
		: located.length > 0
			? overview(located)
			: null;

	const markers = located.map((place) => {
		const on = place.id === selected?.id;
		return {
			coordinate: place.location,
			title: place.name || place.address,
			description: place.name ? place.address : undefined,
			children: (
				<View surface="transparent" style={styles.marker}>
					<Ionicons
						name="location"
						color={on ? colors.primary : "#64748b"}
						size={on ? 32 : 24}
					/>
				</View>
			) };
	});

	/** A new address: look it up again, and drop the old pin if nothing is found. */
	const relocate = async (place: JobAiDraftPlace) => {
		setLocating(place.id);
		try {
			const [found] = await PlaceServices.autocompleteAddress(
				searchable(place.address),
			);
			onChange(place.id, {
				location: found
					? { latitude: found.latitude, longitude: found.longitude }
					: null });
		} finally {
			setLocating(null);
		}
	};

	return (
		<View surface="transparent" style={styles.wrap}>
			{camera ? (
				<View
					surface="transparent"
					style={[
						styles.map,
						{ borderColor: colors.border },
						isDesktop && styles.mapDesktop,
					]}
				>
					<MapLibre markers={markers} camera={camera} locked={false} />
				</View>
			) : null}

			<View surface="transparent" style={styles.list}>
				{places.map((place) => {
					const found = hasLocation(place);
					const on = place.id === selectedId;
					const isSaved = !!place.placeId;
					return (
						<View
							key={place.id}
							surface="surface"
							style={[
								styles.card,
								{
									borderColor: on ? colors.primary : colors.border,
									backgroundColor: on ? colors.primarySubtle : colors.surface },
							]}
						>
							<TouchableOpacity
								accessibilityRole="button"
								accessibilityState={{ expanded: on }}
								activeOpacity={0.7}
								// Again to close it and see all the pins.
								onPress={() => setSelectedId(on ? null : place.id)}
								style={styles.row}
							>
								{locating === place.id ? (
									<ActivityIndicator size="small" color={colors.primary} />
								) : found ? (
									<MapPin size={18} color={colors.primary} />
								) : (
									<MapPinOff size={18} color={colors.warning} />
								)}
								<View surface="transparent" style={{ flex: 1 }}>
									<Text style={[styles.title, { color: colors.text }]}>
										{place.name || place.address}
									</Text>
									{place.name ? (
										<Text variant="caption">{place.address}</Text>
									) : null}
									{!found && locating !== place.id && (
										<Text variant="caption" style={{ color: colors.warning }}>
											{t("placeNotOnMap")}
										</Text>
									)}
								</View>
								<View
									surface="transparent"
									style={[
										styles.badge,
										{
											backgroundColor: isSaved
												? `${colors.success}1F`
												: colors.primarySubtle },
									]}
								>
									<Text
										style={[
											styles.badgeText,
											{ color: isSaved ? colors.success : colors.primary },
										]}
									>
										{isSaved ? t("placeSaved") : t("placeNew")}
									</Text>
								</View>
							</TouchableOpacity>

							{on && (
								<View surface="transparent" style={styles.edit}>
									{isSaved ? (
										<Text variant="caption">{t("savedPlaceLocked")}</Text>
									) : (
										<>
											<FormField label={t("placeName")}>
												<Input
													value={place.name ?? ""}
													onChangeText={(name) =>
														onChange(place.id, { name: name || null })
													}
												/>
											</FormField>
											<FormField label={t("placeAddress")}>
												<Input
													value={place.address}
													onChangeText={(address) =>
														onChange(place.id, { address })
													}
													// Looked up when the typing is done, not on every key.
													onBlur={() => relocate(place)}
													textarea={2}
												/>
											</FormField>
											<Button
												variant="outline"
												onPress={() => setPickingOnMap(place.id)}
												icon={<MapPin size={16} color={colors.primary} />}
											>
												{t(found ? "changeOnMap" : "pickOnMap")}
											</Button>
										</>
									)}
									<TouchableOpacity
										accessibilityRole="button"
										onPress={() => {
											setSelectedId(null);
											onRemove(place.id);
										}}
										activeOpacity={0.7}
										style={styles.remove}
									>
										<Trash2 size={16} color={colors.danger} />
										<Text style={[styles.removeText, { color: colors.danger }]}>
											{t("removePlace")}
										</Text>
									</TouchableOpacity>
								</View>
							)}
						</View>
					);
				})}
			</View>

			<Button
				variant="outline"
				onPress={() => setAddingSaved(true)}
				icon={<Plus size={16} />}
			>
				{t("addSavedPlace")}
			</Button>
			<MapSelectScreen
				visible={!!picking}
				initialLocation={picking?.location ?? null}
				initialQuery={picking?.address ?? ""}
				onCancel={() => setPickingOnMap(null)}
				onConfirm={(location) => {
					if (picking) onChange(picking.id, { location });
					setPickingOnMap(null);
				}}
			/>
			<SavedPlacesModal
				visible={addingSaved}
				onClose={() => setAddingSaved(false)}
				taken={
					new Set(places.map((p) => p.placeId).filter(Boolean) as string[])
				}
				onPick={(place) => {
					onAddSaved(place);
					setAddingSaved(false);
				}}
				t={t}
			/>
		</View>
	);
}

/** The employer's saved places that are not already on the job, to add one. */
function SavedPlacesModal({
	visible,
	onClose,
	taken,
	onPick,
	t }: {
	visible: boolean;
	onClose: () => void;
	taken: Set<string>;
	onPick: (place: JobAiDraftPlace) => void;
	t: Translate;
}) {
	const { colors } = useTheme();
	const { data: saved = [], isLoading } = usePlaces();
	const available = saved.filter((p) => !taken.has(p.id));

	return (
		<ModalUI visible={visible} onVisibleChange={(v) => !v && onClose()}>
			<View surface="transparent" style={styles.modal}>
				<Text style={[styles.modalTitle, { color: colors.text }]}>
					{t("addSavedPlace")}
				</Text>
				{isLoading ? (
					<ActivityIndicator color={colors.primary} />
				) : available.length === 0 ? (
					<Text variant="muted">{t("noSavedPlaces")}</Text>
				) : (
					<ScrollView
						style={{ maxHeight: 360 }}
						contentContainerStyle={styles.list}
					>
						{available.map((place) => (
							<TouchableOpacity
								key={place.id}
								activeOpacity={0.7}
								onPress={() =>
									onPick({
										id: `saved-${place.id}`,
										name: place.name ?? null,
										address: place.address ?? "",
										placeId: place.id,
										location: place.location ?? null })
								}
								style={[
									styles.row,
									styles.savedRow,
									{
										borderColor: colors.border,
										backgroundColor: colors.surface },
								]}
							>
								<MapPin size={18} color={colors.primary} />
								<View surface="transparent" style={{ flex: 1 }}>
									<Text style={[styles.title, { color: colors.text }]}>
										{place.name || place.address}
									</Text>
									{place.name ? (
										<Text variant="caption">{place.address}</Text>
									) : null}
								</View>
							</TouchableOpacity>
						))}
					</ScrollView>
				)}
				<Button variant="outline" onPress={onClose}>
					{t("common:cancel")}
				</Button>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	wrap: { gap: 12 },
	map: {
		width: "100%",
		height: 220,
		borderRadius: 14,
		borderWidth: 1,
		overflow: "hidden" },
	mapDesktop: { height: 320 },
	marker: { alignItems: "center", justifyContent: "center" },
	list: { gap: 10 },
	card: { borderRadius: 14, borderWidth: 1.5, overflow: "hidden" },
	row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
	savedRow: { borderWidth: 1, borderRadius: 12 },
	title: { fontSize: 15, fontWeight: "700" },
	badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
	badgeText: { fontSize: 12, fontWeight: "700" },
	edit: { paddingHorizontal: 12, paddingBottom: 12, gap: 10 },
	remove: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 4 },
	removeText: { fontSize: 14, fontWeight: "600" },
	modal: { padding: 20, gap: 14 },
	modalTitle: { fontSize: 18, fontWeight: "700" } });
