import { Feather } from "@expo/vector-icons";
import {
	CameraView,
	useCameraPermissions,
	useMicrophonePermissions,
} from "expo-camera";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui/font-text";
import { useTheme } from "@/hooks/contexts/theme.context";
import PermissionScreen from "./PermissionScreen";
import ScanOval, { type ScanPhase } from "./ScanOval";

type Challenge = "up" | "down" | "left" | "right" | "blink" | "smile";

const CHALLENGE_DURATION_MS = 2500;

interface FaceScanCameraProps {
	onBack: () => void;
	onScanDone: (videoUri: string, challenges: string[]) => void;
}

export default function FaceScanCamera({
	onBack,
	onScanDone,
}: FaceScanCameraProps) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const cameraRef = useRef<CameraView>(null);

	const CHALLENGE_DATA: Record<Challenge, { title: string; sub: string }> = {
		up: {
			title: t("verification.faceScan.challenges.up.title"),
			sub: t("verification.faceScan.challenges.up.sub"),
		},
		down: {
			title: t("verification.faceScan.challenges.down.title"),
			sub: t("verification.faceScan.challenges.down.sub"),
		},
		left: {
			title: t("verification.faceScan.challenges.left.title"),
			sub: t("verification.faceScan.challenges.left.sub"),
		},
		right: {
			title: t("verification.faceScan.challenges.right.title"),
			sub: t("verification.faceScan.challenges.right.sub"),
		},
		blink: {
			title: t("verification.faceScan.challenges.blink.title"),
			sub: t("verification.faceScan.challenges.blink.sub"),
		},
		smile: {
			title: t("verification.faceScan.challenges.smile.title"),
			sub: t("verification.faceScan.challenges.smile.sub"),
		},
	};

	const [cameraPermission, requestCameraPermission] = useCameraPermissions();
	const [micPermission, requestMicPermission] = useMicrophonePermissions();

	const [phase, setPhase] = useState<ScanPhase>("idle");
	const [activeChallenges, setActiveChallenges] = useState<Challenge[]>([]);
	const [currentIdx, setCurrentIdx] = useState(-1);
	const [videoUri, setVideoUri] = useState<string | null>(null);

	const progressAnim = useRef(new Animated.Value(0)).current;

	const handleStartScan = async () => {
		if (!cameraRef.current) return;

		const shuffled = (Object.keys(CHALLENGE_DATA) as Challenge[])
			.sort(() => 0.5 - Math.random())
			.slice(0, 3);

		setActiveChallenges(shuffled);
		setCurrentIdx(0);
		setPhase("scanning");

		try {
			const recordingPromise = cameraRef.current.recordAsync({
				maxDuration: 15,
				codec: "avc1",
			});

			for (let i = 0; i < shuffled.length; i++) {
				setCurrentIdx(i);
				progressAnim.setValue(0);

				Animated.timing(progressAnim, {
					toValue: 1,
					duration: CHALLENGE_DURATION_MS,
					useNativeDriver: false,
				}).start();

				await new Promise((resolve) =>
					setTimeout(resolve, CHALLENGE_DURATION_MS),
				);
			}

			setPhase("analysing");
			cameraRef.current.stopRecording();

			const result = await recordingPromise;
			if (result?.uri) {
				setVideoUri(result.uri);
				setPhase("done");
			}
		} catch (err) {
			console.error("Recording error:", err);
			setPhase("idle");
		}
	};

	/** Back to the start of the scan: the recording is dropped, new prompts next time. */
	const handleRedo = () => {
		setVideoUri(null);
		setActiveChallenges([]);
		setCurrentIdx(-1);
		progressAnim.setValue(0);
		setPhase("idle");
	};

	const handlePermissions = async () => {
		await requestCameraPermission();
		await requestMicPermission();
	};

	if (!cameraPermission?.granted || !micPermission?.granted) {
		return <PermissionScreen onRequest={handlePermissions} onBack={onBack} />;
	}

	const instruction =
		phase === "scanning" && currentIdx !== -1
			? CHALLENGE_DATA[activeChallenges[currentIdx]]
			: phase === "analysing"
				? {
						title: t("verification.faceScan.phases.analysing.title"),
						sub: t("verification.faceScan.phases.analysing.sub"),
					}
				: phase === "done"
					? {
							title: t("verification.faceScan.phases.done.title"),
							sub: t("verification.faceScan.phases.done.sub"),
						}
					: {
							title: t("verification.faceScan.phases.idle.title"),
							sub: t("verification.faceScan.phases.idle.sub"),
						};

	return (
		<View style={s.root}>
			<CameraView
				ref={cameraRef}
				style={StyleSheet.absoluteFill}
				facing="front"
				mode="video"
				videoQuality="480p"
				videoBitrate={1500000}
			/>

			{/* Camera overlay vignettes — always dark regardless of theme */}
			<View style={[s.vignetteTop, { pointerEvents: "none" }]} />
			<View style={[s.vignetteBottom, { pointerEvents: "none" }]} />

			{/* Top Bar */}
			<View style={[s.topBar, { paddingTop: insets.top + 8 }]}>
				<TouchableOpacity
					onPress={onBack}
					style={s.backBtn}
					disabled={phase !== "idle" && phase !== "done"}
				>
					<Feather
						name="arrow-left"
						size={20}
						color={
							phase === "idle" || phase === "done"
								? "#fff"
								: "rgba(255,255,255,0.3)"
						}
					/>
				</TouchableOpacity>
				<View style={{ width: 36 }} />
			</View>

			{/* Center UI */}
			<View style={[s.center, { pointerEvents: "none" }]}>
				<ScanOval phase={phase} />

				<View style={s.instructionBlock}>
					<Text style={s.instructionTitle}>{instruction.title}</Text>
					<Text style={s.instructionSub}>{instruction.sub}</Text>
				</View>

				{phase === "scanning" && (
					<View style={s.progressWrapper}>
						<Text style={[s.stepCounter, { color: colors.primary }]}>
							{t("verification.faceScan.stepCounter", {
								current: currentIdx + 1,
								total: 3,
							})}
						</Text>
						<View style={s.progressBarTrack}>
							<Animated.View
								style={[s.progressBarFill, { backgroundColor: colors.primary }]}
							/>
						</View>
					</View>
				)}
			</View>

			{/* Bottom Bar */}
			<View style={[s.bottomBar, { paddingBottom: insets.bottom + 24 }]}>
				{phase === "idle" && (
					<TouchableOpacity
						style={[s.btn, { backgroundColor: colors.primary }]}
						onPress={handleStartScan}
						activeOpacity={0.85}
					>
						<Feather
							name="video"
							size={18}
							color="#fff"
							style={{ marginRight: 8 }}
						/>
						<Text style={s.btnText}>
							{t("verification.faceScan.startButton")}
						</Text>
					</TouchableOpacity>
				)}

				{phase === "done" && (
					<TouchableOpacity
						style={[s.btn, s.redoBtn]}
						onPress={handleRedo}
						activeOpacity={0.85}
					>
						<Feather
							name="rotate-ccw"
							size={18}
							color="#fff"
							style={{ marginRight: 8 }}
						/>
						<Text style={s.btnText}>
							{t("verification.faceScan.redoButton")}
						</Text>
					</TouchableOpacity>
				)}
				{phase === "done" && (
					<TouchableOpacity
						style={[s.btn, { backgroundColor: colors.success }]}
						onPress={() => videoUri && onScanDone(videoUri, activeChallenges)}
						activeOpacity={0.85}
					>
						<Feather
							name="check"
							size={18}
							color="#fff"
							style={{ marginRight: 8 }}
						/>
						<Text style={s.btnText}>
							{t("verification.faceScan.finishButton")}
						</Text>
					</TouchableOpacity>
				)}
			</View>
		</View>
	);
}

const s = StyleSheet.create({
	root: { flex: 1, backgroundColor: "#000" },
	vignetteTop: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		height: 220,
		backgroundColor: "rgba(0,0,0,0.5)",
	},
	vignetteBottom: {
		position: "absolute",
		bottom: 0,
		left: 0,
		right: 0,
		height: 320,
		backgroundColor: "rgba(0,0,0,0.6)",
	},
	topBar: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 20,
		zIndex: 10,
	},
	backBtn: {
		width: 36,
		height: 36,
		borderRadius: 10,
		backgroundColor: "rgba(0,0,0,0.4)",
		alignItems: "center",
		justifyContent: "center",
	},
	center: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		bottom: 0,
		alignItems: "center",
		justifyContent: "center",
		gap: 24,
	},
	instructionBlock: { alignItems: "center", gap: 6, paddingHorizontal: 32 },
	instructionTitle: {
		fontSize: 20,
		fontWeight: "700",
		color: "#fff", // always white — rendered over camera
		textAlign: "center",
	},
	instructionSub: {
		fontSize: 14,
		color: "rgba(255,255,255,0.7)", // always white — rendered over camera
		textAlign: "center",
		lineHeight: 20,
	},
	progressWrapper: { alignItems: "center", gap: 8, width: 200 },
	stepCounter: {
		fontWeight: "800",
		fontSize: 12,
		letterSpacing: 1,
		// color applied inline via colors.primary
	},
	progressBarTrack: {
		width: "100%",
		height: 4,
		backgroundColor: "rgba(255,255,255,0.2)",
		borderRadius: 2,
		overflow: "hidden",
	},
	progressBarFill: {
		height: "100%",
		// backgroundColor applied inline via colors.primary
	},
	bottomBar: {
		position: "absolute",
		bottom: 0,
		left: 0,
		right: 0,
		alignItems: "center",
		paddingHorizontal: 24,
		gap: 12,
	},
	// Over the camera, so a translucent outline rather than a theme colour.
	redoBtn: {
		backgroundColor: "rgba(255,255,255,0.12)",
		borderWidth: 1,
		borderColor: "rgba(255,255,255,0.5)",
	},
	btn: {
		flexDirection: "row",
		borderRadius: 14,
		height: 56,
		width: "100%",
		alignItems: "center",
		justifyContent: "center",
		// backgroundColor applied inline via colors.primary / colors.success
	},
	btnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
