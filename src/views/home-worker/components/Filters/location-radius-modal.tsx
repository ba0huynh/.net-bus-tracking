import Slider from "@react-native-community/slider";
import { Map as MapIcon, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Map as AppMap } from "@/components/ui/map";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

export const RADIUS_MIN_KM = 0.5;
/** What the box accepts: most of the country from any spot. */
export const RADIUS_MAX_KM = 1000;
/** The slider stops here; past it, type the number. */
const SLIDER_MAX_KM = 50;

const PREVIEW_HEIGHT = 225;
/** The radius is drawn this far from the centre, so the whole circle shows. */
const PREVIEW_RADIUS_PX = 78;

/**
 * The chosen spot on a small map, with the search radius drawn round it. The
 * zoom follows the radius so the circle always fills about the same part of the
 * preview: at zoom z a pixel covers 78271.5 · cos(latitude) / 2^z metres.
 */
function SpotPreview({
	location,
	radiusKm,
}: {
	location: { latitude: number; longitude: number };
	radiusKm: number;
}) {
	const { colors } = useTheme();
	const metersPerPixelAtZoom0 =
		78271.517 * Math.cos((location.latitude * Math.PI) / 180);
	const zoom = Math.min(
		17,
		Math.max(
			1,
			Math.log2(
				(metersPerPixelAtZoom0 * PREVIEW_RADIUS_PX) / (radiusKm * 1000),
			),
		),
	);
	return (
		<View
			surface="transparent"
			style={[styles.preview, { borderColor: colors.border }]}
		>
			<AppMap
				locked
				camera={{ centerCoordinate: location, zoomLevel: zoom }}
				markers={[{ coordinate: location }]}
			/>
			{/* The radius, centred on the pin; it never takes a tap from the map. */}
			<View
				surface="transparent"
				pointerEvents="none"
				style={styles.circleLayer}
			>
				<View
					surface="transparent"
					style={[
						styles.circle,
						{
							width: PREVIEW_RADIUS_PX * 2,
							height: PREVIEW_RADIUS_PX * 2,
							borderRadius: PREVIEW_RADIUS_PX,
							borderColor: colors.primary,
							backgroundColor: `${colors.primary}26`,
						},
					]}
				/>
			</View>
		</View>
	);
}

const clamp = (km: number) =>
	Math.min(RADIUS_MAX_KM, Math.max(RADIUS_MIN_KM, km));
const format = (km: number) =>
	Number.isInteger(km) ? String(km) : km.toFixed(1);

/**
 * The radius of the job search around a chosen spot: a slider and a box to type
 * in, with the way back to the map and to "no location filter".
 */
export default function LocationRadiusModal({
	visible,
	location,
	radiusKm,
	onClose,
	onPickOnMap,
	onApply,
	onClear,
}: {
	visible: boolean;
	location: { latitude: number; longitude: number } | null;
	radiusKm: number;
	onClose: () => void;
	onPickOnMap: () => void;
	onApply: (radiusKm: number) => void;
	/** Only offered when a filter is already on. */
	onClear?: () => void;
}) {
	const { t } = useTranslate("view:locationRadius.");
	const { colors } = useTheme();
	const [km, setKm] = useState(clamp(radiusKm));
	const [text, setText] = useState(format(clamp(radiusKm)));

	// A fresh start each time it opens (or the radius comes from outside).
	useEffect(() => {
		if (!visible) return;
		setKm(clamp(radiusKm));
		setText(format(clamp(radiusKm)));
	}, [visible, radiusKm]);

	const fromSlider = (value: number) => {
		const next = clamp(Math.round(value * 2) / 2);
		setKm(next);
		setText(format(next));
	};
	const fromText = (value: string) => {
		setText(value);
		const parsed = Number(value.replace(",", "."));
		// Typing "1" on the way to "12" must not jump to the minimum.
		if (Number.isFinite(parsed) && parsed > 0) setKm(clamp(parsed));
	};
	const settleText = () => setText(format(km));

	return (
		<ModalUI visible={visible} onVisibleChange={(v) => !v && onClose()}>
			<View surface="transparent" style={styles.body}>
				{location && <SpotPreview location={location} radiusKm={km} />}

				<View surface="transparent" style={styles.radiusRow}>
					<Text style={[styles.label, { color: colors.text }]}>
						{t("radius")}
					</Text>
					<View surface="transparent" style={styles.inputBox}>
						<Input
							value={text}
							onChangeText={fromText}
							onBlur={settleText}
							keyboardType="decimal-pad"
							containerStyle={styles.radiusInput}
							style={styles.radiusInputText}
						/>
					</View>
				</View>

				<Slider
					value={Math.min(km, SLIDER_MAX_KM)}
					onValueChange={fromSlider}
					minimumValue={RADIUS_MIN_KM}
					maximumValue={SLIDER_MAX_KM}
					step={0.5}
					minimumTrackTintColor={colors.primary}
					maximumTrackTintColor={colors.border}
					thumbTintColor={colors.primary}
					style={styles.slider}
				/>
				<View surface="transparent" style={styles.ends}>
					<Text variant="caption">{format(RADIUS_MIN_KM)} km</Text>
					<Text variant="caption">{SLIDER_MAX_KM} km</Text>
				</View>

				<Button
					variant="outline"
					onPress={onPickOnMap}
					icon={<MapIcon size={16} color={colors.primary} />}
				>
					{t(location ? "changeOnMap" : "pickOnMap")}
				</Button>

				<View surface="transparent" style={styles.actions}>
					{onClear && (
						<Button
							variant="outline"
							onPress={onClear}
							icon={<Trash2 size={16} color={colors.danger} />}
							style={styles.action}
						>
							{t("clear")}
						</Button>
					)}
					<Button
						onPress={() => onApply(km)}
						disabled={!location}
						style={styles.action}
					>
						{t("apply")}
					</Button>
				</View>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	body: { padding: 20, gap: 12 },
	preview: {
		height: PREVIEW_HEIGHT,
		borderRadius: 14,
		borderWidth: 1,
		overflow: "hidden",
	},
	circleLayer: {
		...StyleSheet.absoluteFill,
		alignItems: "center",
		justifyContent: "center",
	},
	circle: { borderWidth: 2 },
	radiusRow: { flexDirection: "row", alignItems: "center", gap: 10 },
	label: { flex: 1, fontSize: 15, fontWeight: "600" },
	inputBox: { width: 88 },
	radiusInput: { height: 44, paddingHorizontal: 10 },
	radiusInputText: {
		width: 0,
		minWidth: 0,
		paddingHorizontal: 0,
		textAlign: "center",
	},
	slider: { width: "100%", height: 36 },
	ends: {
		flexDirection: "row",
		justifyContent: "space-between",
		marginTop: -8,
	},
	actions: { flexDirection: "row", gap: 10, marginTop: 4 },
	action: { flex: 1 },
});
