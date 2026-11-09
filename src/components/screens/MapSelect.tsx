import { FontAwesome5 } from "@expo/vector-icons";
import type { CameraRef } from "@maplibre/maplibre-react-native";
import * as IntentLauncher from "expo-intent-launcher";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Linking,
	Modal,
	Platform,
	Pressable,
	StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DEFAULT_MAP_CENTER } from "@/common/constants/map";
import type { Coordinate } from "@/common/interfaces/Location";
import { noShadow, shadow } from "@/common/styles/shadow";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import { useUserLocationStore } from "@/hooks/stores/UserLocation";
import { Marker, PulseMarker } from "../MapMarker";
import MapAddressSearch, {
	type MapAddressSearchHandle,
} from "../map-address-search";
import useConfirm from "../modals/use-confirm";
import { Map as MapView } from "../ui/map";

const MapSelectScreen = ({
	initialLocation = null,
	initialQuery = "",
	onCancel = () => router.back(),
	onConfirm,
	onClear,
	confirmButtonLabel,
	clearButtonLabel,
	visible,
}: {
	visible: boolean;
	initialLocation?: Coordinate | null;
	/**
	 * An address to start the search box with, when the caller already has one —
	 * the place form's, written before any place was picked on the map. With no
	 * place chosen yet its suggestions show straight away.
	 */
	initialQuery?: string;
	onCancel: () => void;
	onConfirm: (c: Coordinate) => void;
	onClear?: () => void;
	confirmButtonLabel?: string;
	clearButtonLabel?: string;
}) => {
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const [location, setLocation] = useState(initialLocation);
	const [isLocating, setIsLocating] = useState(false);
	const userLocationCached = useUserLocationStore((state) => state.cached);
	const userLocationCurrent = useUserLocationStore((state) => state.current);
	const [defaultCamera, setDefaultCamera] = useState<Coordinate | null>(null);
	const cameraRef = useRef<CameraRef | null>(null);
	const searchRef = useRef<MapAddressSearchHandle>(null);

	const hasLocationChanged = (() => {
		if (!location) return false;
		if (!initialLocation) return true;
		return (
			location.latitude !== initialLocation.latitude ||
			location.longitude !== initialLocation.longitude
		);
	})();

	const [canRenderMap, setCanRenderMap] = useState(false);

	useEffect(() => {
		if (canRenderMap) return;
		setCanRenderMap(!!(location || userLocationCurrent || userLocationCached));
	}, [canRenderMap, location, userLocationCached, userLocationCurrent]);

	useEffect(() => {
		if (defaultCamera) return;
		setDefaultCamera(location ?? userLocationCurrent ?? userLocationCached);
	}, [defaultCamera, location, userLocationCached, userLocationCurrent]);

	// The device-IP lookup can stall for as long as a request may (20 s); a map
	// that is blank that long looks broken. With nothing known after a moment,
	// open on Ho Chi Minh City — the pin and "locate me" still take over.
	useEffect(() => {
		if (canRenderMap || !visible) return;
		const timer = setTimeout(() => {
			setDefaultCamera((current) => current ?? DEFAULT_MAP_CENTER);
			setCanRenderMap(true);
		}, 2000);
		return () => clearTimeout(timer);
	}, [canRenderMap, visible]);

	useEffect(() => {
		if (!userLocationCached && !location) {
			useUserLocationStore.getState().fetchUserLocationCached();
		}
	}, [userLocationCached, location]);

	useEffect(() => {
		if (!visible) return;
		if (userLocationCurrent) return;
		(async () => {
			const enabled = await Location.hasServicesEnabledAsync();
			if (!enabled) return;
			const { status } = await Location.getForegroundPermissionsAsync();
			if (status !== "granted") return;
			const result = await Location.getCurrentPositionAsync({
				accuracy: Location.Accuracy.Balanced,
			});
			useUserLocationStore.getState().setCurrnet({
				latitude: result.coords.latitude,
				longitude: result.coords.longitude,
			});
		})();
	}, [visible, userLocationCurrent]);

	useEffect(() => {
		if (!visible) return;
		setLocation(initialLocation);
	}, [visible, initialLocation]);

	const { confirm, confirmElement } = useConfirm();

	const canConfirm = onClear ? !!location : !!(location && hasLocationChanged);

	const handleConfirm = () => {
		if (location && canConfirm) onConfirm(location);
	};

	const handleLocateMe = async () => {
		setIsLocating(true);
		if (userLocationCurrent) {
			setIsLocating(false);
			setDefaultCamera(userLocationCurrent);
			setCanRenderMap(false);
			setLocation(userLocationCurrent);
			return;
		}

		const enabled = await Location.hasServicesEnabledAsync();
		if (!enabled) {
			// Not left spinning: nothing is being located until they come back.
			setIsLocating(false);
			confirm({
				title: "Dịch vụ vị trí đã tắt",
				description:
					"Vui lòng bật dịch vụ vị trí (GPS) để ứng dụng có thể xác định vị trí của bạn.",
				cancelLabel: "Hủy",
				confirmLabel: "Bật Vị Trí",
				onConfirm: () => {
					if (Platform.OS === "android") {
						IntentLauncher.startActivityAsync(
							IntentLauncher.ActivityAction.LOCATION_SOURCE_SETTINGS,
						);
					} else {
						Linking.openURL("App-Prefs:Privacy&path=LOCATION");
					}
				},
			});
			return;
		}

		const currentPermission = await Location.getForegroundPermissionsAsync();
		const { status } =
			currentPermission.status === "granted"
				? currentPermission
				: await Location.requestForegroundPermissionsAsync();
		if (status !== "granted") {
			setIsLocating(false);
			confirm({
				title: "Quyền truy cập vị trí bị từ chối",
				description:
					"Vui lòng cấp quyền truy cập vị trí trong cài đặt ứng dụng.",
				cancelLabel: "Hủy",
				confirmLabel: "Mở cài đặt",
				onConfirm: () => Linking.openSettings(),
			});
			return;
		}

		const result = await Location.getCurrentPositionAsync({
			accuracy: Location.Accuracy.Balanced,
		});
		const coordinate = {
			latitude: result.coords.latitude,
			longitude: result.coords.longitude,
		};
		setDefaultCamera(coordinate);
		setCanRenderMap(false);
		setLocation(coordinate);
		useUserLocationStore.getState().setCurrnet(coordinate);
		setIsLocating(false);
	};

	/** An address was picked from the search: the marker goes there and the map follows. */
	const handlePickAddress = ({ latitude, longitude }: Coordinate) => {
		const coordinate = { latitude, longitude };
		// The map may not be drawn yet — nothing known to centre it on until now —
		// and then it opens here; once drawn, the camera is moved.
		setDefaultCamera(coordinate);
		setLocation(coordinate);
		cameraRef.current?.setCamera({
			centerCoordinate: [longitude, latitude],
			zoomLevel: 17,
			animationDuration: 600,
		});
	};

	const styles = makeStyles(colors);

	return (
		<Modal
			visible={visible}
			animationType="slide"
			statusBarTranslucent
			onRequestClose={onCancel}
		>
			<View
				surface="surface"
				style={[styles.container, { paddingTop: insets.top }]}
			>
				{/* Map fills remaining space */}
				<View surface="transparent" style={styles.mapWrapper}>
					{canRenderMap && (
						<MapView
							select={{
								onSelect: (c) => {
									setLocation(c);
									searchRef.current?.close();
								},
							}}
							camera={{
								ref: cameraRef,
								defaultSettings: {
									centerCoordinate: defaultCamera,
									zoomLevel: 15,
								},
							}}
							markers={[
								...(userLocationCurrent
									? [
											{
												children: (
													<PulseMarker size={24} color={colors.primary} />
												),
												coordinate: userLocationCurrent,
											},
										]
									: []),
								...(location
									? [{ children: <Marker />, coordinate: location }]
									: []),
							]}
						/>
					)}

					{/* Find a place by its address instead of tapping for it. Over the map,
              so every screen that picks a place here has it. */}
					<MapAddressSearch
						ref={searchRef}
						initialQuery={initialQuery}
						suggestOnOpen={!!initialQuery && !initialLocation}
						near={location ?? userLocationCurrent ?? userLocationCached}
						onSelect={handlePickAddress}
					/>

					{/* Floating locate-me button */}
					<Pressable
						style={styles.locateButton}
						onPress={handleLocateMe}
						disabled={isLocating}
					>
						{isLocating ? (
							<ActivityIndicator size="small" color={colors.primary} />
						) : (
							<FontAwesome5
								name="location-arrow"
								size={18}
								color={colors.primary}
							/>
						)}
					</Pressable>
				</View>

				{/* Footer */}
				<View
					surface="surface"
					style={[styles.mapFooter, { paddingBottom: insets.bottom + 20 }]}
				>
					<View surface="transparent" style={styles.mapButtonsRow}>
						{onClear ? (
							<Pressable
								onPress={onClear}
								style={[
									styles.mapCancelButton,
									{
										borderColor: colors.danger + "55",
										backgroundColor:
											colors.dangerSubtle || colors.danger + "10",
									},
								]}
							>
								<FontAwesome5
									name="trash-alt"
									size={15}
									color={colors.danger}
								/>
								<Text
									style={{
										color: colors.danger,
										fontWeight: "600",
										fontSize: 14,
									}}
								>
									{clearButtonLabel || "Xóa bộ lọc"}
								</Text>
							</Pressable>
						) : (
							<Pressable onPress={onCancel} style={styles.mapCancelButton}>
								<FontAwesome5 name="times" size={16} color={colors.textMuted} />
								<Text variant="muted" style={styles.mapCancelButtonText}>
									Hủy
								</Text>
							</Pressable>
						)}
						<Pressable
							onPress={handleConfirm}
							style={[
								styles.mapConfirmButton,
								!canConfirm && styles.mapConfirmButtonDisabled,
							]}
							disabled={!canConfirm}
						>
							<FontAwesome5
								name="check"
								size={16}
								color={canConfirm ? "#FFFFFF" : colors.textMuted}
							/>
							<Text
								style={[
									styles.mapConfirmButtonText,
									!canConfirm && styles.mapConfirmButtonTextDisabled,
								]}
							>
								{confirmButtonLabel || "Xác nhận"}
							</Text>
						</Pressable>
					</View>
				</View>
			</View>
			{confirmElement}
		</Modal>
	);
};

export default MapSelectScreen;

const makeStyles = (
	colors: ReturnType<
		typeof import("@/hooks/contexts/theme.context").useTheme
	>["colors"],
) =>
	StyleSheet.create({
		container: {
			flex: 1,
		},
		mapWrapper: {
			flex: 1,
		},
		mapFooter: {
			paddingHorizontal: 20,
			paddingTop: 20,
			borderTopWidth: 1,
			borderTopColor: colors.border,
		},
		mapButtonsRow: {
			flexDirection: "row",
			gap: 12,
		},
		mapCancelButton: {
			flex: 1,
			height: 52,
			backgroundColor: colors.surface,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 12,
			flexDirection: "row",
			justifyContent: "center",
			alignItems: "center",
			gap: 8,
		},
		mapCancelButtonText: {
			fontSize: 16,
			fontWeight: "600",
		},
		mapConfirmButton: {
			flex: 1,
			height: 52,
			backgroundColor: colors.primary,
			borderRadius: 12,
			flexDirection: "row",
			justifyContent: "center",
			alignItems: "center",
			gap: 8,
			...shadow({
				color: colors.primary,
				offsetX: 0,
				offsetY: 4,
				opacity: 0.3,
				blur: 8,
				elevation: 4,
			}),
		},
		mapConfirmButtonDisabled: {
			backgroundColor: colors.border,
			...noShadow,
		},
		mapConfirmButtonText: {
			fontSize: 16,
			fontWeight: "600",
			color: "#FFFFFF",
		},
		mapConfirmButtonTextDisabled: {
			color: colors.textMuted,
		},
		locateButton: {
			position: "absolute",
			bottom: 16,
			right: 16,
			width: 48,
			height: 48,
			borderRadius: 24,
			backgroundColor: colors.surface,
			justifyContent: "center",
			alignItems: "center",
			...shadow({
				color: "#000",
				offsetX: 0,
				offsetY: 2,
				opacity: 0.2,
				blur: 4,
				elevation: 5,
			}),
		},
	});
