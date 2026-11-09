import {
	CameraView,
	useCameraPermissions,
	useMicrophonePermissions,
} from "expo-camera";
import { Image as ExpoImage } from "expo-image";
import {
	Camera as CameraIcon,
	Check,
	RotateCcw,
	Video as VideoIcon,
	X,
	Zap,
	ZapOff,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Modal,
	Platform,
	StyleSheet,
	TouchableOpacity,
	// React Native's own View, not the themed one: that paints the theme
	// background on every box without a colour, which turned the control bars
	// into solid white strips and hid the white shutter on them.
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import { useTheme } from "@/hooks/contexts/theme.context";

export interface AppCameraCapturedAsset {
	uri: string;
	width?: number;
	height?: number;
	type?: "photo" | "video";
}

export interface AppCameraViewProps {
	mode?: "photo" | "video";
	/** Seconds a recording may run; none means no limit. */
	maxDuration?: number;
	onClose: () => void;
	onCapture: (asset: AppCameraCapturedAsset) => void;
	/**
	 * When given, a taken photo can also be kept with "Take another": it is
	 * handed here and the camera goes straight back to live for the next one.
	 * Leave it out where only one photo is wanted (or the limit is reached).
	 */
	onCaptureAndContinue?: (asset: AppCameraCapturedAsset) => void;
	/** How many are already kept, shown while taking more. */
	capturedCount?: number;
}

export interface AppCameraModalProps extends AppCameraViewProps {
	visible: boolean;
}

export function AppCameraView({
	mode = "photo",
	maxDuration,
	onClose,
	onCapture,
	onCaptureAndContinue,
	capturedCount = 0,
}: AppCameraViewProps) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();

	const cameraRef = useRef<CameraView>(null);
	const [facing, setFacing] = useState<"back" | "front">("back");
	const [flash, setFlash] = useState<"off" | "on">("off");
	const [isCapturing, setIsCapturing] = useState(false);
	const [isRecording, setIsRecording] = useState(false);
	const [recordingSeconds, setRecordingSeconds] = useState(0);

	const [capturedPhoto, setCapturedPhoto] = useState<{
		uri: string;
		width?: number;
		height?: number;
	} | null>(null);

	const [capturedVideo, setCapturedVideo] = useState<{
		uri: string;
	} | null>(null);

	const [cameraPermission, requestCameraPermission] = useCameraPermissions();
	const [micPermission, requestMicPermission] = useMicrophonePermissions();

	useEffect(() => {
		if (!cameraPermission?.granted) {
			requestCameraPermission();
		}
		if (mode === "video" && !micPermission?.granted) {
			requestMicPermission();
		}
	}, [mode]);

	// Video recording timer
	useEffect(() => {
		let timer: any;
		if (isRecording) {
			timer = setInterval(() => {
				setRecordingSeconds((prev) => {
					if (maxDuration && prev + 1 >= maxDuration) {
						handleStopRecording();
						return maxDuration;
					}
					return prev + 1;
				});
			}, 1000);
		}
		return () => {
			if (timer) clearInterval(timer);
		};
	}, [isRecording, maxDuration]);

	const handleRequestPermissions = async () => {
		await requestCameraPermission();
		if (mode === "video") {
			await requestMicPermission();
		}
	};

	const handleCapturePhoto = async () => {
		if (!cameraRef.current || isCapturing) return;
		setIsCapturing(true);
		try {
			const picture = await cameraRef.current.takePictureAsync({
				quality: 0.7,
			});
			if (picture?.uri) {
				setCapturedPhoto({
					uri: picture.uri,
					width: picture.width,
					height: picture.height,
				});
			}
		} catch (err) {
			console.warn("Failed to take picture with CameraView:", err);
		} finally {
			setIsCapturing(false);
		}
	};

	const handleStartRecording = async () => {
		if (!cameraRef.current || isRecording) return;
		setIsRecording(true);
		setRecordingSeconds(0);
		try {
			const videoPromise = cameraRef.current.recordAsync(
				maxDuration ? { maxDuration } : {},
			);
			const video = await videoPromise;
			if (video?.uri) {
				setCapturedVideo({ uri: video.uri });
			}
		} catch (err) {
			console.warn("Failed to record video with CameraView:", err);
		} finally {
			setIsRecording(false);
		}
	};

	const handleStopRecording = () => {
		if (cameraRef.current && isRecording) {
			cameraRef.current.stopRecording();
			setIsRecording(false);
		}
	};

	const handleConfirmPhoto = () => {
		if (!capturedPhoto) return;
		onCapture({
			uri: capturedPhoto.uri,
			width: capturedPhoto.width,
			height: capturedPhoto.height,
			type: "photo",
		});
	};

	const handleConfirmVideo = () => {
		if (!capturedVideo) return;
		onCapture({
			uri: capturedVideo.uri,
			type: "video",
		});
	};

	/** Keeps what was just taken (photo or video) and goes back to the live camera. */
	const handleTakeAnother = () => {
		if (!onCaptureAndContinue) return;
		if (capturedPhoto) {
			onCaptureAndContinue({
				uri: capturedPhoto.uri,
				width: capturedPhoto.width,
				height: capturedPhoto.height,
				type: "photo",
			});
		} else if (capturedVideo) {
			onCaptureAndContinue({ uri: capturedVideo.uri, type: "video" });
		} else return;
		handleRetake();
	};

	const handleRetake = () => {
		setCapturedPhoto(null);
		setCapturedVideo(null);
		setRecordingSeconds(0);
		setIsRecording(false);
	};

	const formatTimer = (secs: number) => {
		const m = Math.floor(secs / 60);
		const s = secs % 60;
		return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
	};

	const hasPermission =
		cameraPermission?.granted && (mode !== "video" || micPermission?.granted);

	return (
		<View style={styles.container}>
			{!hasPermission ? (
				<View style={[styles.permissionBox, { paddingTop: insets.top + 20 }]}>
					<Text style={styles.permissionTitle}>
						{t("components.shiftReport.cameraDeniedTitle", {
							defaultValue: "Quyền truy cập Camera",
						})}
					</Text>
					<Text style={styles.permissionDesc}>
						{t("components.shiftReport.cameraDeniedMessage", {
							defaultValue:
								"Vui lòng cho phép ứng dụng truy cập máy ảnh để chụp ảnh minh chứng.",
						})}
					</Text>
					<Button
						label={t("common.allow", { defaultValue: "Cấp quyền truy cập" })}
						onPress={handleRequestPermissions}
						style={{ marginTop: 16 }}
					/>
					<Button
						variant="outline"
						label={t("common.cancel", { defaultValue: "Hủy" })}
						onPress={onClose}
						style={{ marginTop: 8 }}
					/>
				</View>
			) : capturedPhoto ? (
				/* Captured Photo Preview Screen */
				<View style={styles.previewContainer}>
					<View style={styles.stage}>
						<ExpoImage
							source={{ uri: capturedPhoto.uri }}
							style={StyleSheet.absoluteFill}
							contentFit="contain"
						/>
					</View>
					<View
						style={[
							styles.previewBottomBar,
							{ paddingBottom: Math.max(insets.bottom, 20) },
						]}
					>
						<TouchableOpacity
							style={styles.previewActionBtn}
							onPress={handleRetake}
						>
							<RotateCcw size={20} color="#fff" />
							<Text style={styles.previewActionText}>
								{t("common.retake", { defaultValue: "Chụp lại" })}
							</Text>
						</TouchableOpacity>
						{/* Keep this one and go straight on to the next */}
						{onCaptureAndContinue && (
							<TouchableOpacity
								style={styles.previewActionBtn}
								onPress={handleTakeAnother}
							>
								<CameraIcon size={20} color="#fff" />
								<Text style={styles.previewActionText}>
									{t("common.takeAnother", { defaultValue: "Chụp tiếp" })}
								</Text>
							</TouchableOpacity>
						)}
						<TouchableOpacity
							style={[styles.previewActionBtn, styles.previewConfirmBtn]}
							onPress={handleConfirmPhoto}
						>
							<Check size={22} color="#fff" />
							<Text style={styles.previewActionText}>
								{t("common.usePhoto", { defaultValue: "Sử dụng ảnh" })}
							</Text>
						</TouchableOpacity>
					</View>
				</View>
			) : capturedVideo ? (
				/* Captured Video Preview Screen */
				<View style={styles.previewContainer}>
					<View style={styles.videoPreviewPlaceholder}>
						<VideoIcon size={64} color="#fff" />
						<Text
							style={{
								color: "#fff",
								marginTop: 12,
								fontSize: 16,
								fontWeight: "600",
							}}
						>
							{t("components.shiftCard.videoBadge", {
								defaultValue: "Video đã quay",
							})}
						</Text>
					</View>
					<View
						style={[
							styles.previewBottomBar,
							{ paddingBottom: Math.max(insets.bottom, 20) },
						]}
					>
						<TouchableOpacity
							style={styles.previewActionBtn}
							onPress={handleRetake}
						>
							<RotateCcw size={22} color="#fff" />
							<Text style={styles.previewActionText}>
								{t("common.recordAgain", { defaultValue: "Quay lại" })}
							</Text>
						</TouchableOpacity>
						{/* Keep this clip and go straight on to recording the next */}
						{onCaptureAndContinue && (
							<TouchableOpacity
								style={styles.previewActionBtn}
								onPress={handleTakeAnother}
							>
								<VideoIcon size={20} color="#fff" />
								<Text style={styles.previewActionText}>
									{t("common.recordAnother", { defaultValue: "Quay tiếp" })}
								</Text>
							</TouchableOpacity>
						)}
						<TouchableOpacity
							style={[styles.previewActionBtn, styles.previewConfirmBtn]}
							onPress={handleConfirmVideo}
						>
							<Check size={22} color="#fff" />
							<Text style={styles.previewActionText}>
								{t("common.useVideo", { defaultValue: "Sử dụng video" })}
							</Text>
						</TouchableOpacity>
					</View>
				</View>
			) : (
				/* Live Camera View */
				<>
					{/* Controls sit in their own bars above and below the picture, not on it */}
					<View
						style={[
							styles.topBar,
							{
								paddingTop:
									Math.max(insets.top, 12) + (Platform.OS === "ios" ? 4 : 8),
							},
						]}
					>
						<TouchableOpacity style={styles.circleBtn} onPress={onClose}>
							<X size={22} color="#fff" />
						</TouchableOpacity>

						{!isRecording && capturedCount > 0 && (
							<View style={styles.timerBadge}>
								<Text style={styles.timerText}>
									{t("common.photosTaken", {
										count: capturedCount,
										defaultValue: `Đã có ${capturedCount}`,
									})}
								</Text>
							</View>
						)}

						{isRecording && (
							<View style={styles.timerBadge}>
								<View style={styles.recordingDot} />
								<Text style={styles.timerText}>
									{formatTimer(recordingSeconds)}
									{maxDuration ? ` / ${formatTimer(maxDuration)}` : ""}
								</Text>
							</View>
						)}

						<View style={styles.topRightActions}>
							{mode === "photo" && (
								<TouchableOpacity
									style={styles.circleBtn}
									onPress={() =>
										setFlash((prev) => (prev === "off" ? "on" : "off"))
									}
								>
									{flash === "on" ? (
										<Zap size={20} color="#FBBF24" />
									) : (
										<ZapOff size={20} color="#fff" />
									)}
								</TouchableOpacity>
							)}
							<TouchableOpacity
								style={styles.circleBtn}
								onPress={() =>
									setFacing((prev) => (prev === "back" ? "front" : "back"))
								}
							>
								<RotateCcw size={20} color="#fff" />
							</TouchableOpacity>
						</View>
					</View>

					<View style={styles.stage}>
						<CameraView
							ref={cameraRef}
							style={StyleSheet.absoluteFill}
							facing={facing}
							flash={flash}
							mode={mode === "video" ? "video" : "picture"}
						/>
					</View>

					{/* Bottom Shutter Controls */}
					<View
						style={[
							styles.bottomBar,
							{ paddingBottom: Math.max(insets.bottom, 24) },
						]}
					>
						{mode === "photo" ? (
							<TouchableOpacity
								style={styles.shutterOuter}
								onPress={handleCapturePhoto}
								disabled={isCapturing}
								activeOpacity={0.7}
							>
								{isCapturing ? (
									<ActivityIndicator size="small" color="#fff" />
								) : (
									<View style={styles.shutterInner} />
								)}
							</TouchableOpacity>
						) : (
							<TouchableOpacity
								style={[
									styles.recordOuter,
									isRecording && styles.recordingOuterActive,
								]}
								onPress={
									isRecording ? handleStopRecording : handleStartRecording
								}
								activeOpacity={0.7}
							>
								<View
									style={[
										styles.recordInner,
										isRecording && styles.recordInnerActive,
									]}
								/>
							</TouchableOpacity>
						)}
					</View>
				</>
			)}
		</View>
	);
}

export default function AppCameraModal({
	visible,
	...props
}: AppCameraModalProps) {
	if (!visible) return null;
	return (
		<Modal
			visible={visible}
			animationType="slide"
			transparent={false}
			onRequestClose={props.onClose}
		>
			<AppCameraView {...props} />
		</Modal>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: "#000",
	},
	permissionBox: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: 24,
		backgroundColor: "#18181B",
	},
	permissionTitle: {
		color: "#fff",
		fontSize: 18,
		fontWeight: "700",
		marginBottom: 8,
	},
	permissionDesc: {
		color: "#A1A1AA",
		fontSize: 14,
		textAlign: "center",
		lineHeight: 20,
	},
	topBar: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingBottom: 12,
		backgroundColor: "#000",
	},
	/** The camera feed or the photo taken: everything between the two bars. */
	stage: {
		flex: 1,
		overflow: "hidden",
		backgroundColor: "#000",
	},
	circleBtn: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: "rgba(255, 255, 255, 0.14)",
		alignItems: "center",
		justifyContent: "center",
	},
	topRightActions: {
		flexDirection: "row",
		gap: 12,
	},
	timerBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		backgroundColor: "rgba(0, 0, 0, 0.65)",
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 999,
	},
	recordingDot: {
		width: 8,
		height: 8,
		borderRadius: 4,
		backgroundColor: "#EF4444",
	},
	timerText: {
		color: "#fff",
		fontSize: 13,
		fontWeight: "700",
	},
	bottomBar: {
		alignItems: "center",
		justifyContent: "center",
		paddingTop: 20,
		backgroundColor: "#000",
	},
	shutterOuter: {
		width: 76,
		height: 76,
		borderRadius: 38,
		borderWidth: 4,
		borderColor: "#fff",
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "rgba(255, 255, 255, 0.2)",
	},
	shutterInner: {
		width: 58,
		height: 58,
		borderRadius: 29,
		backgroundColor: "#fff",
	},
	recordOuter: {
		width: 76,
		height: 76,
		borderRadius: 38,
		borderWidth: 4,
		borderColor: "#EF4444",
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "rgba(239, 68, 68, 0.2)",
	},
	recordingOuterActive: {
		borderColor: "#fff",
	},
	recordInner: {
		width: 58,
		height: 58,
		borderRadius: 29,
		backgroundColor: "#EF4444",
	},
	recordInnerActive: {
		width: 32,
		height: 32,
		borderRadius: 6,
	},
	previewContainer: {
		flex: 1,
		backgroundColor: "#000",
	},
	videoPreviewPlaceholder: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#18181B",
	},
	previewBottomBar: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		flexWrap: "wrap",
		gap: 10,
		paddingHorizontal: 16,
		paddingTop: 16,
		backgroundColor: "#000",
	},
	previewActionBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 12,
		paddingHorizontal: 16,
		borderRadius: 999,
		backgroundColor: "rgba(255, 255, 255, 0.2)",
	},
	previewConfirmBtn: {
		backgroundColor: "#2563EB",
	},
	previewActionText: {
		color: "#fff",
		fontSize: 15,
		fontWeight: "700",
	},
});
