import * as ImagePicker from "expo-image-picker";
import * as IntentLauncher from "expo-intent-launcher";
import * as Location from "expo-location";
import {
	Camera,
	FileText,
	ImagePlus,
	LogIn,
	LogOut,
	MapPin,
	MapPinOff,
	Video,
	X,
} from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Linking,
	Modal,
	Platform,
	Pressable,
	View as RNView,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import Toast from "react-native-toast-message";
import generateRandomId from "@/common/functions/generateRandomId";
import type { Coordinate } from "@/common/interfaces/Location";
import { shadow } from "@/common/styles/shadow";
import Image from "@/components/ui/image";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VideoFrameThumbnail from "@/components/video-frame-thumbnail";
import { useKeyboard } from "@/hooks/contexts/keyboard.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import { AppCameraView } from "./app-camera-modal";

/** One photo or video waiting to be sent with the check-in/out. */
export interface CheckInOutMediaItem {
	id: string;
	asset: ImagePicker.ImagePickerAsset;
	type: "photo" | "video";
}

export interface CheckInOutSubmitData {
	medias: CheckInOutMediaItem[];
	message: string;
	/** Found while the popup was open; the action looks it up itself when missing. */
	location: Coordinate | null;
	/** The worker switched location off: send without one, and do not look it up. */
	withoutLocation: boolean;
}

/** Why there is no location yet, so the popup can say how to fix it. */
type LocationProblem = "gps-off" | "denied" | "unavailable";

interface CheckInOutModalProps {
	visible: boolean;
	mode: "checkIn" | "checkOut";
	onClose: () => void;
	onSubmit: (data: CheckInOutSubmitData) => Promise<boolean | void>;
}

export function CheckInOutModal({
	visible,
	mode,
	onClose,
	onSubmit,
}: CheckInOutModalProps) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { keyboardHeight } = useKeyboard();

	const [mediaList, setMediaList] = useState<CheckInOutMediaItem[]>([]);
	const addMedia = (items: Omit<CheckInOutMediaItem, "id">[]) =>
		setMediaList((prev) => [
			...prev,
			...items.map((item) => ({ ...item, id: generateRandomId() })),
		]);
	const [cameraMode, setCameraMode] = useState<"photo" | "video" | null>(null);
	const [message, setMessage] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);

	const isCheckIn = mode === "checkIn";

	// Check-in and check-out both need the phone's location. Found as soon as the
	// popup opens and shown, so a problem is fixed here rather than on submit.
	const [location, setLocation] = useState<Coordinate | null>(null);
	const [isLocating, setIsLocating] = useState(false);
	const [locationProblem, setLocationProblem] =
		useState<LocationProblem | null>(null);
	/** The worker's switch: on, the location is read every second; off, nothing is read or sent. */
	const [trackingEnabled, setTrackingEnabled] = useState(true);

	/**
	 * One reading: is GPS on, is access allowed, and where the phone is now.
	 * Run every second while the popup is open, so turning GPS on or off (or
	 * walking to the site) shows here without anything to press.
	 */
	const inFlight = useRef(false);
	async function readLocation(isActive: () => boolean) {
		if (inFlight.current) return;
		inFlight.current = true;
		try {
			if (!(await Location.hasServicesEnabledAsync())) {
				if (!isActive()) return;
				setLocation(null);
				setLocationProblem("gps-off");
				return;
			}
			// Only looked at, never asked again: the one prompt is on opening.
			const permission = await Location.getForegroundPermissionsAsync();
			if (permission.status !== "granted") {
				if (!isActive()) return;
				setLocation(null);
				setLocationProblem("denied");
				return;
			}
			const position = await Location.getCurrentPositionAsync({
				accuracy: Location.Accuracy.Balanced,
			});
			if (!isActive()) return;
			setLocation({
				latitude: position.coords.latitude,
				longitude: position.coords.longitude,
			});
			setLocationProblem(null);
		} catch {
			// A missed reading keeps the last good one; with none yet, say so.
			if (isActive()) {
				setLocation((current) => {
					if (!current) setLocationProblem("unavailable");
					return current;
				});
			}
		} finally {
			inFlight.current = false;
			if (isActive()) setIsLocating(false);
		}
	}

	useEffect(() => {
		if (!visible || !trackingEnabled) {
			setLocation(null);
			setLocationProblem(null);
			setIsLocating(false);
			// On by default each time the popup opens.
			if (!visible) setTrackingEnabled(true);
			return;
		}
		let active = true;
		const isActive = () => active;
		setIsLocating(true);
		(async () => {
			// Ask once, up front; the readings after only check.
			await Location.requestForegroundPermissionsAsync().catch(() => null);
			if (active) void readLocation(isActive);
		})();
		const timer = setInterval(() => void readLocation(isActive), 1000);
		return () => {
			active = false;
			clearInterval(timer);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [visible, trackingEnabled]);

	/** Where to fix it; the next reading picks up the change by itself. */
	function fixLocation() {
		if (locationProblem === "gps-off") {
			if (Platform.OS === "android") {
				IntentLauncher.startActivityAsync(
					IntentLauncher.ActivityAction.LOCATION_SOURCE_SETTINGS,
				).catch(() => Linking.openSettings());
			} else if (Platform.OS === "ios") {
				Linking.openSettings().catch(() => {});
			}
			return;
		}
		if (locationProblem === "denied") {
			if (Platform.OS === "web") {
				Location.requestForegroundPermissionsAsync().catch(() => null);
			} else {
				Linking.openSettings().catch(() => {});
			}
		}
	}

	const animatedWrapperStyle = useAnimatedStyle(() => ({
		transform: [{ translateY: -keyboardHeight.value / 2 }],
	}));

	const resetState = () => {
		setMediaList([]);
		setMessage("");
	};

	const handleClose = () => {
		if (isSubmitting) return;
		resetState();
		onClose();
	};

	const handleCapturePhoto = () => {
		setCameraMode("photo");
	};

	const handleCaptureVideo = () => {
		setCameraMode("video");
	};

	const handlePickFromLibrary = async () => {
		try {
			const permission =
				await ImagePicker.requestMediaLibraryPermissionsAsync();
			if (!permission.granted) {
				Toast.show({
					type: "error",
					text1: t("components.shiftCard.libraryDeniedTitle", {
						defaultValue: "Cần quyền truy cập thư viện",
					}),
					text2: t("components.shiftCard.libraryDeniedMessage", {
						defaultValue: "Vui lòng cho phép truy cập thư viện trong cài đặt.",
					}),
				});
				return;
			}
			// Several at once, photos and videos mixed, any number and any length.
			const result = await ImagePicker.launchImageLibraryAsync({
				mediaTypes: ["images", "videos"],
				quality: 0.8,
				allowsMultipleSelection: true,
				selectionLimit: 0,
				orderedSelection: true,
				preferredAssetRepresentationMode:
					ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Automatic,
			});
			if (result.canceled || !result.assets?.length) return;
			addMedia(
				result.assets.map((asset) => ({
					asset,
					type: asset.type === "video" ? "video" : "photo",
				})),
			);
		} catch (error) {
			console.warn("Pick from library error, retrying fallback:", error);
			try {
				const fallbackResult = await ImagePicker.launchImageLibraryAsync({
					mediaTypes: ["images", "videos"],
					quality: 0.8,
					allowsMultipleSelection: true,
					selectionLimit: 0,
				});
				if (fallbackResult.canceled || !fallbackResult.assets?.length) return;
				addMedia(
					fallbackResult.assets.map((asset) => ({
						asset,
						type: asset.type === "video" ? "video" : "photo",
					})),
				);
			} catch (err2) {
				console.warn("Fallback pick from library failed:", err2);
				Toast.show({
					type: "error",
					text1: t("components.shiftReport.failed"),
				});
			}
		}
	};

	const handleRemoveMedia = (id: string) => {
		setMediaList((prev) => prev.filter((item) => item.id !== id));
	};

	const handleSubmit = async () => {
		if (isSubmitting) return;
		setIsSubmitting(true);
		try {
			const success = await onSubmit({
				medias: mediaList,
				message,
				location: trackingEnabled ? location : null,
				withoutLocation: !trackingEnabled,
			});
			if (success !== false) {
				resetState();
			}
		} finally {
			setIsSubmitting(false);
		}
	};

	const title = isCheckIn
		? t("components.shiftCard.checkInModalTitle")
		: t("components.shiftCard.checkOutModalTitle");
	const description = isCheckIn
		? t("components.shiftCard.checkInModalDescription")
		: t("components.shiftCard.checkOutModalDescription");
	const confirmBtnLabel = isCheckIn
		? t("components.shiftCard.checkInButton")
		: t("components.shiftCard.checkOutButton");
	const notePlaceholder = isCheckIn
		? t("components.shiftCard.checkInNotePlaceholder", {
				defaultValue: "Ghi chú khi vào ca (không bắt buộc)...",
			})
		: t("components.shiftCard.checkOutNotePlaceholder", {
				defaultValue: "Ghi chú khi ra ca (không bắt buộc)...",
			});

	const HeaderIcon = isCheckIn ? LogIn : LogOut;
	const accentColor = isCheckIn ? colors.primary : colors.primary;

	return (
		<Modal
			visible={visible}
			transparent={!cameraMode}
			animationType={cameraMode ? "none" : "fade"}
			onRequestClose={cameraMode ? () => setCameraMode(null) : handleClose}
			statusBarTranslucent
		>
			{cameraMode ? (
				<AppCameraView
					mode={cameraMode}
					onClose={() => setCameraMode(null)}
					capturedCount={mediaList.length}
					onCaptureAndContinue={(asset) =>
						addMedia([
							{
								asset: {
									uri: asset.uri,
									width: asset.width || 0,
									height: asset.height || 0,
								} as ImagePicker.ImagePickerAsset,
								type: asset.type || "photo",
							},
						])
					}
					onCapture={(asset) => {
						addMedia([
							{
								asset: {
									uri: asset.uri,
									width: asset.width || 0,
									height: asset.height || 0,
								} as ImagePicker.ImagePickerAsset,
								type: asset.type || cameraMode || "photo",
							},
						]);
						setCameraMode(null);
					}}
				/>
			) : (
				<>
					<Pressable
						style={styles.overlay}
						onPress={handleClose}
						disabled={isSubmitting}
					/>

					<RNView style={styles.wrapper}>
						<Animated.View
							style={[
								styles.dialog,
								{ borderColor: colors.border, backgroundColor: colors.surface },
								animatedWrapperStyle,
							]}
						>
							{/* Header */}
							<View surface="transparent" style={styles.header}>
								<View
									surface="transparent"
									style={[
										styles.iconBadge,
										{ backgroundColor: accentColor + "18" },
									]}
								>
									<HeaderIcon size={20} color={accentColor} />
								</View>
								<View surface="transparent" style={styles.headerTextWrap}>
									<Text variant="subheading" style={styles.title}>
										{title}
									</Text>
									<Text variant="muted" style={styles.description}>
										{description}
									</Text>
								</View>
								<TouchableOpacity
									onPress={handleClose}
									disabled={isSubmitting}
									hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
									style={styles.closeBtn}
								>
									<X size={18} color={colors.textMuted} />
								</TouchableOpacity>
							</View>

							<ScrollView
								style={styles.scrollContent}
								showsVerticalScrollIndicator={false}
								keyboardShouldPersistTaps="handled"
							>
								{/* Location: shown up front, with the worker's switch to stop sharing it */}
								<View
									surface="transparent"
									style={[
										styles.locationBox,
										!trackingEnabled
											? {
													backgroundColor: colors.background,
													borderColor: colors.border,
												}
											: location
												? {
														backgroundColor: colors.success + "14",
														borderColor: colors.success + "38",
													}
												: locationProblem
													? {
															backgroundColor: colors.warning + "14",
															borderColor: colors.warning + "40",
														}
													: {
															backgroundColor: colors.background,
															borderColor: colors.border,
														},
									]}
								>
									{!trackingEnabled ? (
										<MapPinOff size={16} color={colors.textMuted} />
									) : isLocating ? (
										<ActivityIndicator size="small" color={colors.textMuted} />
									) : location ? (
										<MapPin size={16} color={colors.success} />
									) : (
										<MapPinOff size={16} color={colors.warning} />
									)}
									<View surface="transparent" style={styles.locationTextWrap}>
										<Text
											style={[
												styles.locationTitle,
												{
													color:
														!trackingEnabled || isLocating
															? colors.textMuted
															: location
																? colors.success
																: colors.warning,
												},
											]}
										>
											{!trackingEnabled
												? t("components.shiftCard.locationSharingOff")
												: isLocating
													? t("components.shiftCard.locationFinding")
													: location
														? t("components.shiftCard.locationFound")
														: locationProblem === "gps-off"
															? t("components.shiftCard.locationGpsOff")
															: locationProblem === "denied"
																? t("components.shiftCard.locationDenied")
																: t("components.shiftCard.locationUnavailable")}
										</Text>
										{!trackingEnabled ? (
											<Text variant="muted" style={styles.locationHint}>
												{t("components.shiftCard.locationSharingOffHint")}
											</Text>
										) : (
											!isLocating &&
											!location && (
												<Text variant="muted" style={styles.locationHint}>
													{t("components.shiftCard.locationNeeded")}
												</Text>
											)
										)}
									</View>
									{trackingEnabled &&
										!isLocating &&
										!location &&
										(locationProblem === "gps-off" ||
											locationProblem === "denied") &&
										!(
											locationProblem === "gps-off" && Platform.OS === "web"
										) && (
											<TouchableOpacity
												onPress={fixLocation}
												hitSlop={8}
												accessibilityRole="button"
											>
												<Text
													style={[
														styles.locationAction,
														{ color: colors.primary },
													]}
												>
													{locationProblem === "gps-off"
														? t("components.shiftCard.locationTurnOn")
														: Platform.OS === "web"
															? t("components.shiftCard.locationRetry")
															: t("components.shiftReport.openSettings")}
												</Text>
											</TouchableOpacity>
										)}
									<Switch
										checked={trackingEnabled}
										onCheckedChange={setTrackingEnabled}
										disabled={isSubmitting}
										accessibilityLabel={t(
											"components.shiftCard.locationSharing",
										)}
									/>
								</View>

								{/* Media Section */}
								<View surface="transparent" style={styles.section}>
									<View surface="transparent" style={styles.sectionHeader}>
										<Camera size={14} color={colors.text} />
										<Text style={styles.sectionTitle}>
											{t("components.shiftCard.attachMediaTitle", {
												defaultValue: "Hình ảnh hoặc Video minh chứng",
											})}
										</Text>
										<Text variant="muted" style={styles.optionalTag}>
											{t("common.optional", {
												defaultValue: "(không bắt buộc)",
											})}
										</Text>
									</View>

									<Text variant="muted" style={styles.sectionHint}>
										{t("components.shiftCard.attachMediaHint", {
											defaultValue:
												"Chụp ảnh hoặc quay video tại nơi làm việc để nhà tuyển dụng xác nhận.",
										})}
									</Text>

									{/* Everything picked so far, each removable */}
									{mediaList.length > 0 && (
										<View surface="transparent" style={styles.mediaGrid}>
											{mediaList.map((item) => (
												<View
													key={item.id}
													surface="transparent"
													style={[
														styles.mediaThumb,
														{ borderColor: colors.border },
													]}
												>
													{item.type === "video" ? (
														<VideoFrameThumbnail
															uri={item.asset.uri}
															style={styles.mediaPreview}
														/>
													) : (
														<Image
															source={item.asset.uri}
															style={styles.mediaPreview}
															contentFit="cover"
															enablePreview
														/>
													)}
													{item.type === "video" && (
														<View
															surface="transparent"
															style={styles.mediaBadge}
														>
															<Video size={11} color="#fff" />
														</View>
													)}
													<TouchableOpacity
														style={styles.removeThumbBtn}
														onPress={() => handleRemoveMedia(item.id)}
														disabled={isSubmitting}
														hitSlop={6}
														accessibilityRole="button"
														accessibilityLabel={t(
															"components.shiftCard.removeMedia",
															{ defaultValue: "Gỡ bỏ" },
														)}
													>
														<X size={12} color="#fff" />
													</TouchableOpacity>
												</View>
											))}
										</View>
									)}

									{mediaList.length > 0 && (
										<Text variant="muted" style={styles.mediaCount}>
											{t("components.shiftCard.mediaCount", {
												count: mediaList.length,
											})}
										</Text>
									)}

									{/* Add more: camera or library, any mix */}
									{
										<View surface="transparent" style={styles.optionsRow}>
											<TouchableOpacity
												style={[
													styles.optionTile,
													{
														borderColor: colors.border,
														backgroundColor: colors.background,
													},
												]}
												onPress={handleCapturePhoto}
												disabled={isSubmitting}
												activeOpacity={0.7}
											>
												<View
													surface="transparent"
													style={[
														styles.optionIconCircle,
														{ backgroundColor: colors.primary + "16" },
													]}
												>
													<Camera size={18} color={colors.primary} />
												</View>
												<Text style={styles.optionTileText}>
													{t("components.shiftCard.takePhoto", {
														defaultValue: "Chụp ảnh",
													})}
												</Text>
											</TouchableOpacity>

											<TouchableOpacity
												style={[
													styles.optionTile,
													{
														borderColor: colors.border,
														backgroundColor: colors.background,
													},
												]}
												onPress={handleCaptureVideo}
												disabled={isSubmitting}
												activeOpacity={0.7}
											>
												<View
													surface="transparent"
													style={[
														styles.optionIconCircle,
														{ backgroundColor: colors.primary + "16" },
													]}
												>
													<Video size={18} color={colors.primary} />
												</View>
												<Text style={styles.optionTileText}>
													{t("components.shiftCard.recordVideo", {
														defaultValue: "Quay video",
													})}
												</Text>
											</TouchableOpacity>

											<TouchableOpacity
												style={[
													styles.optionTile,
													{
														borderColor: colors.border,
														backgroundColor: colors.background,
													},
												]}
												onPress={handlePickFromLibrary}
												disabled={isSubmitting}
												activeOpacity={0.7}
											>
												<View
													surface="transparent"
													style={[
														styles.optionIconCircle,
														{ backgroundColor: colors.textMuted + "16" },
													]}
												>
													<ImagePlus size={18} color={colors.text} />
												</View>
												<Text style={styles.optionTileText}>
													{t("components.shiftCard.chooseFromLibrary", {
														defaultValue: "Thư viện",
													})}
												</Text>
											</TouchableOpacity>
										</View>
									}
								</View>

								{/* Note / Message Section */}
								<View surface="transparent" style={styles.section}>
									<View surface="transparent" style={styles.sectionHeader}>
										<FileText size={14} color={colors.text} />
										<Text style={styles.sectionTitle}>
											{t("components.shiftCard.noteLabel", {
												defaultValue: "Ghi chú thêm",
											})}
										</Text>
										<Text variant="muted" style={styles.optionalTag}>
											{t("common.optional", {
												defaultValue: "(không bắt buộc)",
											})}
										</Text>
									</View>

									<Input
										value={message}
										onChangeText={setMessage}
										placeholder={notePlaceholder}
										textarea={2}
										maxRows={4}
										maxLength={500}
										editable={!isSubmitting}
									/>
								</View>
							</ScrollView>

							{/* Footer Buttons */}
							<View surface="transparent" style={styles.footer}>
								<Pressable
									style={({ pressed }) => [
										styles.button,
										{
											backgroundColor: colors.surface,
											borderColor: colors.border,
											borderWidth: 1,
										},
										pressed && { backgroundColor: colors.border + "40" },
									]}
									onPress={handleClose}
									disabled={isSubmitting}
								>
									<Text style={{ color: colors.text, fontWeight: "600" }}>
										{t("common.cancel")}
									</Text>
								</Pressable>

								<Pressable
									style={({ pressed }) => [
										styles.button,
										{
											backgroundColor: isSubmitting
												? colors.border
												: accentColor,
										},
										pressed && { opacity: 0.85 },
									]}
									onPress={handleSubmit}
									disabled={isSubmitting}
								>
									{isSubmitting ? (
										<ActivityIndicator size="small" color="#fff" />
									) : (
										<Text style={styles.submitBtnText}>{confirmBtnLabel}</Text>
									)}
								</Pressable>
							</View>
						</Animated.View>
					</RNView>
				</>
			)}
		</Modal>
	);
}

const styles = StyleSheet.create({
	locationBox: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 12,
		paddingVertical: 10,
		marginBottom: 16,
	},
	locationTextWrap: { flex: 1, gap: 2 },
	locationTitle: { fontSize: 13, fontWeight: "700" },
	locationHint: { fontSize: 12, lineHeight: 16 },
	locationAction: { fontSize: 13, fontWeight: "700" },
	overlay: {
		...StyleSheet.absoluteFill,
		backgroundColor: "rgba(0, 0, 0, 0.6)",
	},
	wrapper: {
		...StyleSheet.absoluteFill,
		pointerEvents: "box-none",
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 20,
	},
	dialog: {
		width: "100%",
		maxWidth: 440,
		maxHeight: "90%",
		borderRadius: 20,
		padding: 20,
		borderWidth: 1,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 8,
			opacity: 0.2,
			blur: 24,
		}),
	},
	header: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 12,
		marginBottom: 16,
	},
	iconBadge: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
	},
	headerTextWrap: {
		flex: 1,
		gap: 3,
	},
	title: {
		fontSize: 17,
		fontWeight: "700",
	},
	description: {
		fontSize: 13,
		lineHeight: 18,
	},
	closeBtn: {
		padding: 4,
	},
	scrollContent: {
		maxHeight: 400,
	},
	section: {
		marginBottom: 16,
	},
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginBottom: 4,
	},
	sectionTitle: {
		fontSize: 13,
		fontWeight: "700",
	},
	optionalTag: {
		fontSize: 12,
	},
	sectionHint: {
		fontSize: 12,
		lineHeight: 16,
		marginBottom: 10,
	},
	optionsRow: {
		flexDirection: "row",
		gap: 10,
	},
	optionTile: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		paddingVertical: 14,
		borderRadius: 14,
		borderWidth: 1,
	},
	optionIconCircle: {
		width: 38,
		height: 38,
		borderRadius: 19,
		alignItems: "center",
		justifyContent: "center",
	},
	optionTileText: {
		fontSize: 12,
		fontWeight: "600",
	},
	mediaGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
		marginBottom: 6,
	},
	mediaThumb: {
		width: 76,
		height: 76,
		borderRadius: 10,
		overflow: "hidden",
		borderWidth: 1,
		position: "relative",
	},
	removeThumbBtn: {
		position: "absolute",
		top: 4,
		right: 4,
		width: 20,
		height: 20,
		borderRadius: 10,
		backgroundColor: "rgba(0, 0, 0, 0.65)",
		alignItems: "center",
		justifyContent: "center",
	},
	mediaCount: { fontSize: 12, marginBottom: 10 },
	mediaPreview: {
		width: "100%",
		height: "100%",
	},
	mediaBadge: {
		position: "absolute",
		bottom: 4,
		left: 4,
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		backgroundColor: "rgba(0, 0, 0, 0.65)",
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 6,
	},
	footer: {
		flexDirection: "row",
		gap: 12,
		marginTop: 8,
	},
	button: {
		flex: 1,
		height: 44,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
	},
	submitBtnText: {
		fontSize: 15,
		fontWeight: "700",
		color: "#FFFFFF",
	},
});
