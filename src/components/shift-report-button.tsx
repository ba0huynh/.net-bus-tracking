import * as ImagePicker from "expo-image-picker";
import * as IntentLauncher from "expo-intent-launcher";
import * as Location from "expo-location";
import {
	Camera,
	FileText,
	ImagePlus,
	MapPin,
	MapPinOff,
	Video,
	X,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Linking,
	Platform,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import Toast from "react-native-toast-message";
import generateRandomId from "@/common/functions/generateRandomId";
import { getDeviceCurrentLocation } from "@/common/functions/getDeviceLocation";
import type { Coordinate } from "@/common/interfaces/Location";
import { AppCameraView } from "@/components/modals/app-camera-modal";
import useConfirm from "@/components/modals/use-confirm";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import { Input } from "@/components/ui/input";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VideoFrameThumbnail from "@/components/video-frame-thumbnail";
import { useAuth } from "@/features/auth/hooks/auth.context";
import {
	type ReportMediaType,
	sendShiftReport,
} from "@/features/shift-list-worker/shift-report.api";
import { useTheme } from "@/hooks/contexts/theme.context";

export interface ShiftReportMediaItem {
	id: string;
	asset: ImagePicker.ImagePickerAsset;
	type: ReportMediaType;
}

/**
 * "Report" on a shift that is under way:
 * Send an optional message, one or multiple photos/videos, or both.
 */
export default function ShiftReportButton({ shiftId }: { shiftId: string }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { auth } = useAuth().state;
	const { confirm, confirmElement } = useConfirm();

	const [isOpen, setIsOpen] = useState(false);
	const [cameraMode, setCameraMode] = useState<"photo" | "video" | null>(null);
	const [mediaList, setMediaList] = useState<ShiftReportMediaItem[]>([]);
	const [message, setMessage] = useState("");
	const [isSending, setIsSending] = useState(false);
	const [location, setLocation] = useState<Coordinate | null>(null);
	const [isLocationEnabled, setIsLocationEnabled] = useState(true);
	const [isLocating, setIsLocating] = useState(false);

	const reset = () => {
		setMediaList([]);
		setMessage("");
		setLocation(null);
		setIsLocationEnabled(true);
		setCameraMode(null);
	};

	useEffect(() => {
		if (!isOpen) {
			setLocation(null);
			return;
		}
		if (isLocationEnabled) {
			let active = true;
			setIsLocating(true);
			(async () => {
				try {
					const coords = await getDeviceCurrentLocation();
					if (active) {
						if (coords) {
							setLocation(coords);
						} else {
							setIsLocationEnabled(false);
						}
					}
				} finally {
					if (active) setIsLocating(false);
				}
			})();
			return () => {
				active = false;
			};
		}
	}, [isOpen, isLocationEnabled]);

	async function toggleLocation() {
		if (isLocationEnabled) {
			setIsLocationEnabled(false);
			setLocation(null);
			return;
		}

		setIsLocating(true);
		try {
			const servicesEnabled = await Location.hasServicesEnabledAsync();
			if (!servicesEnabled) {
				confirm({
					title: t("components.shiftReport.locationServiceDisabledTitle"),
					description: t(
						"components.shiftReport.locationServiceDisabledMessage",
					),
					cancelLabel: t("components.shiftReport.cancel"),
					confirmLabel: t("components.shiftReport.enableLocation"),
					onConfirm: () => {
						if (Platform.OS === "android") {
							IntentLauncher.startActivityAsync(
								IntentLauncher.ActivityAction.LOCATION_SOURCE_SETTINGS,
							);
						} else {
							Linking.openURL("App-Prefs:Privacy&path=LOCATION").catch(() =>
								Linking.openSettings(),
							);
						}
					},
				});
				return;
			}

			const permission = await Location.requestForegroundPermissionsAsync();
			if (permission.status !== "granted") {
				confirm({
					title: t("components.shiftReport.locationPermissionDeniedTitle"),
					description: t(
						"components.shiftReport.locationPermissionDeniedMessage",
					),
					cancelLabel: t("components.shiftReport.cancel"),
					confirmLabel: t("components.shiftReport.openSettings"),
					onConfirm: () => Linking.openSettings(),
				});
				return;
			}

			const coords = await getDeviceCurrentLocation();
			if (coords) {
				setLocation(coords);
				setIsLocationEnabled(true);
			}
		} finally {
			setIsLocating(false);
		}
	}

	function capture(type: ReportMediaType) {
		setCameraMode(type);
	}

	function removeMedia(id: string) {
		setMediaList((prev) => prev.filter((m) => m.id !== id));
	}

	async function pickFromLibrary() {
		try {
			const permission =
				await ImagePicker.requestMediaLibraryPermissionsAsync();
			if (!permission.granted) {
				confirm({
					title: t("components.shiftCard.libraryDeniedTitle", {
						defaultValue: "Cần quyền truy cập thư viện",
					}),
					description: t("components.shiftCard.libraryDeniedMessage", {
						defaultValue:
							"Vui lòng cho phép truy cập thư viện ảnh trong cài đặt.",
					}),
					confirmLabel: t("components.shiftReport.openSettings"),
					cancelLabel: t("components.shiftReport.cancel"),
					onConfirm: () => Linking.openSettings(),
				});
				return;
			}
			const result = await ImagePicker.launchImageLibraryAsync({
				mediaTypes: ["images", "videos"],
				allowsMultipleSelection: true,
				quality: 0.8,
				preferredAssetRepresentationMode:
					ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Automatic,
			});
			if (result.canceled || !result.assets || result.assets.length === 0)
				return;
			const newItems: ShiftReportMediaItem[] = result.assets.map((a) => ({
				id: generateRandomId(),
				asset: a,
				type: a.type === "video" ? "video" : "photo",
			}));
			setMediaList((prev) => [...prev, ...newItems]);
		} catch (error) {
			console.warn("Pick from library error, retrying fallback:", error);
			try {
				const fallbackResult = await ImagePicker.launchImageLibraryAsync({
					mediaTypes: ["images", "videos"],
					allowsMultipleSelection: true,
					quality: 0.8,
				});
				if (
					fallbackResult.canceled ||
					!fallbackResult.assets ||
					fallbackResult.assets.length === 0
				)
					return;
				const newItems: ShiftReportMediaItem[] = fallbackResult.assets.map(
					(a) => ({
						id: generateRandomId(),
						asset: a,
						type: a.type === "video" ? "video" : "photo",
					}),
				);
				setMediaList((prev) => [...prev, ...newItems]);
			} catch (err2) {
				console.warn("Fallback pick from library failed:", err2);
				Toast.show({
					type: "error",
					text1: t("components.shiftReport.failed", {
						defaultValue: "Không thể chọn tệp",
					}),
				});
			}
		}
	}

	async function send() {
		if (!auth || isSending || (!message.trim() && mediaList.length === 0))
			return;
		setIsSending(true);
		try {
			const ok = await sendShiftReport({
				token: auth.session.token,
				userId: auth.user.id,
				shiftId,
				location: isLocationEnabled ? location : undefined,
				medias: mediaList.map((m) => ({ asset: m.asset, type: m.type })),
				message,
			});
			if (!ok) {
				Toast.show({
					type: "error",
					text1: t("components.shiftReport.failed"),
				});
				return;
			}
			Toast.show({ type: "success", text1: t("components.shiftReport.sent") });
			reset();
			setIsOpen(false);
		} finally {
			setIsSending(false);
		}
	}

	const canSend = !!message.trim() || mediaList.length > 0;

	return (
		<>
			<TouchableOpacity
				style={styles.trigger}
				onPress={() => setIsOpen(true)}
				activeOpacity={0.7}
				accessibilityRole="button"
			>
				<FileText size={15} color={colors.primary} />
				<Text style={[styles.triggerText, { color: colors.primary }]}>
					{t("components.shiftReport.button")}
				</Text>
			</TouchableOpacity>

			<ModalUI
				visible={isOpen}
				mode={cameraMode ? "fullscreen" : "popup"}
				disableSafeArea={!!cameraMode}
				onVisibleChange={(open) => {
					if (!open && !isSending) {
						setCameraMode(null);
						reset();
						setIsOpen(false);
					}
				}}
			>
				{cameraMode ? (
					<AppCameraView
						mode={cameraMode}
						onClose={() => setCameraMode(null)}
						capturedCount={mediaList.length}
						onCaptureAndContinue={(asset) =>
							setMediaList((prev) => [
								...prev,
								{
									id: generateRandomId(),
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
							setMediaList((prev) => [
								...prev,
								{
									id: generateRandomId(),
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
						<View surface="transparent" style={styles.modalHeader}>
							<View surface="transparent" style={styles.titleWrap}>
								<Text variant="subheading" style={styles.title}>
									{t("components.shiftReport.composeTitle")}
								</Text>
								<Text variant="muted" style={styles.description}>
									{t("components.shiftReport.chooseDescription")}
								</Text>
							</View>
							<TouchableOpacity
								style={styles.closeBtn}
								onPress={() => {
									if (!isSending) {
										reset();
										setIsOpen(false);
									}
								}}
								disabled={isSending}
								hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
							>
								<X size={18} color={colors.textMuted} />
							</TouchableOpacity>
						</View>

						<ScrollView
							style={styles.scrollContent}
							showsVerticalScrollIndicator={false}
							keyboardShouldPersistTaps="handled"
						>
							{/* Media Section */}
							<View surface="transparent" style={styles.section}>
								<View surface="transparent" style={styles.sectionHeader}>
									<Camera size={14} color={colors.text} />
									<Text style={styles.sectionTitle}>
										{t("components.shiftCard.attachMediaTitle", {
											defaultValue: "Hình ảnh hoặc Video minh chứng",
										})}
									</Text>
									{mediaList.length > 0 && (
										<View
											surface="transparent"
											style={[
												styles.countBadge,
												{ backgroundColor: colors.primary + "18" },
											]}
										>
											<Text
												style={[
													styles.countBadgeText,
													{ color: colors.primary },
												]}
											>
												{mediaList.length}
											</Text>
										</View>
									)}
									<Text variant="muted" style={styles.optionalTag}>
										{t("common.optional", { defaultValue: "(không bắt buộc)" })}
									</Text>
								</View>

								{mediaList.length > 0 ? (
									<>
										<ScrollView
											horizontal
											showsHorizontalScrollIndicator={false}
											contentContainerStyle={styles.mediaScrollList}
											style={styles.mediaScrollView}
										>
											{mediaList.map((item) => (
												<View
													key={item.id}
													surface="transparent"
													style={[
														styles.mediaThumbCard,
														{ borderColor: colors.border },
													]}
												>
													{item.type === "video" ? (
														<VideoFrameThumbnail
															uri={item.asset.uri}
															style={styles.mediaThumbPreview}
														/>
													) : (
														<Image
															source={item.asset.uri}
															style={styles.mediaThumbPreview}
															contentFit="cover"
															enablePreview
														/>
													)}

													<View
														surface="transparent"
														style={styles.mediaThumbBadge}
													>
														{item.type === "video" ? (
															<>
																<Video size={10} color="#fff" />
																<Text style={styles.mediaThumbBadgeText}>
																	Video
																</Text>
															</>
														) : (
															<>
																<Camera size={10} color="#fff" />
																<Text style={styles.mediaThumbBadgeText}>
																	Ảnh
																</Text>
															</>
														)}
													</View>

													<TouchableOpacity
														style={styles.removeThumbBtn}
														onPress={() => removeMedia(item.id)}
														disabled={isSending}
														hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
														activeOpacity={0.8}
													>
														<X size={12} color="#fff" />
													</TouchableOpacity>
												</View>
											))}
										</ScrollView>

										{/* Compact Add Buttons */}
										<View surface="transparent" style={styles.compactAddRow}>
											<TouchableOpacity
												style={[
													styles.compactAddBtn,
													{
														borderColor: colors.border,
														backgroundColor: colors.background,
													},
												]}
												onPress={() => capture("photo")}
												disabled={isSending}
												activeOpacity={0.7}
											>
												<Camera size={14} color={colors.primary} />
												<Text
													style={[
														styles.compactAddBtnText,
														{ color: colors.text },
													]}
												>
													+ {t("components.shiftReport.photo")}
												</Text>
											</TouchableOpacity>

											<TouchableOpacity
												style={[
													styles.compactAddBtn,
													{
														borderColor: colors.border,
														backgroundColor: colors.background,
													},
												]}
												onPress={() => capture("video")}
												disabled={isSending}
												activeOpacity={0.7}
											>
												<Video size={14} color={colors.primary} />
												<Text
													style={[
														styles.compactAddBtnText,
														{ color: colors.text },
													]}
												>
													+ {t("components.shiftReport.video")}
												</Text>
											</TouchableOpacity>

											<TouchableOpacity
												style={[
													styles.compactAddBtn,
													{
														borderColor: colors.border,
														backgroundColor: colors.background,
													},
												]}
												onPress={pickFromLibrary}
												disabled={isSending}
												activeOpacity={0.7}
											>
												<ImagePlus size={14} color={colors.primary} />
												<Text
													style={[
														styles.compactAddBtnText,
														{ color: colors.text },
													]}
												>
													+{" "}
													{t("components.shiftCard.chooseFromLibrary", {
														defaultValue: "Thư viện",
													})}
												</Text>
											</TouchableOpacity>
										</View>
									</>
								) : (
									<View surface="transparent" style={styles.optionsRow}>
										<TouchableOpacity
											style={[
												styles.optionTile,
												{
													borderColor: colors.border,
													backgroundColor: colors.background,
												},
											]}
											onPress={() => capture("photo")}
											disabled={isSending}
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
												{t("components.shiftReport.photo")}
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
											onPress={() => capture("video")}
											disabled={isSending}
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
												{t("components.shiftReport.video")}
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
											onPress={pickFromLibrary}
											disabled={isSending}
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
								)}
							</View>

							{/* Location pill */}
							<TouchableOpacity
								style={[
									styles.locationPill,
									isLocationEnabled
										? {
												backgroundColor: colors.success + "14",
												borderColor: colors.success + "38",
											}
										: {
												backgroundColor: colors.surface,
												borderColor: colors.border,
											},
								]}
								onPress={toggleLocation}
								activeOpacity={0.7}
								disabled={isLocating || isSending}
								accessibilityRole="button"
							>
								{isLocating ? (
									<ActivityIndicator
										size="small"
										color={
											isLocationEnabled ? colors.success : colors.textMuted
										}
									/>
								) : isLocationEnabled ? (
									<MapPin size={15} color={colors.success} />
								) : (
									<MapPinOff size={15} color={colors.textMuted} />
								)}
								<Text
									style={[
										styles.locationPillText,
										{
											color: isLocationEnabled
												? colors.success
												: colors.textMuted,
										},
									]}
								>
									{isLocating
										? t("components.shiftReport.locationLoading")
										: isLocationEnabled
											? t("components.shiftReport.locationEnabled")
											: t("components.shiftReport.locationDisabled")}
								</Text>
								<View
									surface="transparent"
									style={[
										styles.locationStatusDot,
										{
											backgroundColor: isLocationEnabled
												? colors.success
												: colors.border,
										},
									]}
								/>
							</TouchableOpacity>

							{/* Message field */}
							<View surface="transparent" style={styles.messageField}>
								<Text style={styles.messageLabel}>
									{t("components.shiftReport.messageLabel")}
								</Text>
								<Input
									value={message}
									onChangeText={setMessage}
									placeholder={t("components.shiftReport.messagePlaceholder")}
									textarea={3}
									maxRows={5}
									maxLength={1000}
									editable={!isSending}
								/>
							</View>
						</ScrollView>

						<View surface="transparent" style={styles.actions}>
							<Button
								variant="outline"
								size="sm"
								style={styles.action}
								label={t("components.shiftReport.cancel")}
								onPress={() => {
									reset();
									setIsOpen(false);
								}}
								disabled={isSending}
							/>
							<Button
								size="sm"
								style={styles.action}
								label={t("components.shiftReport.send")}
								onPress={send}
								disabled={isSending || !canSend}
								loading={isSending}
							/>
						</View>
					</>
				)}
			</ModalUI>
			{confirmElement}
		</>
	);
}

const styles = StyleSheet.create({
	trigger: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingVertical: 6,
	},
	triggerText: { fontSize: 13, fontWeight: "700" },
	modalHeader: {
		flexDirection: "row",
		alignItems: "flex-start",
		justifyContent: "space-between",
		gap: 12,
		marginBottom: 12,
	},
	titleWrap: {
		flex: 1,
		gap: 2,
	},
	closeBtn: {
		padding: 4,
	},
	title: { fontSize: 17, fontWeight: "700" },
	description: { fontSize: 13, lineHeight: 18 },
	scrollContent: { maxHeight: 440 },
	section: { marginTop: 4, marginBottom: 12 },
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginBottom: 8,
	},
	sectionTitle: {
		fontSize: 13,
		fontWeight: "700",
	},
	countBadge: {
		paddingHorizontal: 7,
		paddingVertical: 2,
		borderRadius: 10,
	},
	countBadgeText: {
		fontSize: 11,
		fontWeight: "700",
	},
	optionalTag: {
		fontSize: 12,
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
	mediaScrollView: {
		marginBottom: 10,
	},
	mediaScrollList: {
		gap: 10,
		paddingVertical: 2,
	},
	mediaThumbCard: {
		width: 110,
		height: 110,
		borderRadius: 12,
		overflow: "hidden",
		borderWidth: 1,
		position: "relative",
	},
	mediaThumbPreview: {
		width: "100%",
		height: "100%",
	},
	mediaThumbBadge: {
		position: "absolute",
		bottom: 6,
		left: 6,
		flexDirection: "row",
		alignItems: "center",
		gap: 3,
		backgroundColor: "rgba(0, 0, 0, 0.65)",
		paddingHorizontal: 6,
		paddingVertical: 2,
		borderRadius: 4,
	},
	mediaThumbBadgeText: {
		color: "#fff",
		fontSize: 10,
		fontWeight: "600",
	},
	removeThumbBtn: {
		position: "absolute",
		top: 6,
		right: 6,
		width: 22,
		height: 22,
		borderRadius: 11,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "rgba(0, 0, 0, 0.7)",
	},
	compactAddRow: {
		flexDirection: "row",
		gap: 8,
	},
	compactAddBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 5,
		paddingVertical: 8,
		borderRadius: 10,
		borderWidth: 1,
	},
	compactAddBtnText: {
		fontSize: 11,
		fontWeight: "600",
	},
	locationPill: {
		flexDirection: "row",
		alignItems: "center",
		alignSelf: "flex-start",
		gap: 7,
		paddingVertical: 6,
		paddingHorizontal: 12,
		borderRadius: 20,
		borderWidth: 1,
		marginTop: 2,
		marginBottom: 6,
	},
	locationPillText: {
		fontSize: 12,
		fontWeight: "600",
	},
	locationStatusDot: {
		width: 6,
		height: 6,
		borderRadius: 3,
		marginLeft: 2,
	},
	messageField: { gap: 6, marginTop: 6, marginBottom: 16 },
	messageLabel: { fontSize: 13, fontWeight: "600" },
	actions: { flexDirection: "row", gap: 12, marginTop: 6 },
	action: { flex: 1 },
});
