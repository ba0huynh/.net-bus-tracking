import { Ionicons } from "@expo/vector-icons";
import { ArrowLeft, ExternalLink, MapPin } from "lucide-react-native";
import { Linking, Platform, StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import { Button } from "@/components/ui/button";
import { Map as MapLibre } from "@/components/ui/map";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

export interface ReportLocationModalProps {
	visible: boolean;
	onClose: () => void;
	location: { latitude: number; longitude: number } | null;
	title?: string;
	timestamp?: string;
	address?: string;
}

export function openExternalMapApp(
	coordinate: { latitude: number; longitude: number },
	label?: string,
) {
	const { latitude, longitude } = coordinate;
	const url = Platform.select({
		ios: `maps:0,0?q=${latitude},${longitude}`,
		android: `geo:0,0?q=${latitude},${longitude}${label ? `(${encodeURIComponent(label)})` : ""}`,
		default: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
	});
	if (url) {
		Linking.openURL(url).catch(() => {
			Linking.openURL(
				`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
			);
		});
	}
}

export default function ReportLocationModal({
	visible,
	onClose,
	location,
	title = "Vị trí đã ghi nhận",
	timestamp,
	address,
}: ReportLocationModalProps) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();

	if (!location) return null;

	return (
		<ModalUI
			visible={visible}
			onVisibleChange={(v) => !v && onClose()}
			mode="fullscreen"
		>
			<View surface="background" style={styles.fullscreenContainer}>
				{/* Header Bar */}
				<View
					surface="surface"
					style={[
						styles.header,
						{
							borderBottomColor: colors.border,
						},
					]}
				>
					<TouchableOpacity
						onPress={onClose}
						style={[styles.backButton, { backgroundColor: colors.surface }]}
						hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
						accessibilityRole="button"
						accessibilityLabel="Đóng"
					>
						<ArrowLeft size={22} color={colors.text} />
					</TouchableOpacity>
					<View surface="transparent" style={styles.headerTitleWrap}>
						<Text
							style={[styles.headerTitle, { color: colors.text }]}
							numberOfLines={1}
						>
							{title}
						</Text>
						{!!timestamp && (
							<Text
								variant="caption"
								style={{ color: colors.textMuted }}
								numberOfLines={1}
							>
								{timestamp}
							</Text>
						)}
					</View>
					<TouchableOpacity
						onPress={() => openExternalMapApp(location, title)}
						style={[
							styles.headerActionBtn,
							{ backgroundColor: colors.primary + "18" },
						]}
						hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
						accessibilityRole="button"
						accessibilityLabel="Mở ứng dụng bản đồ"
					>
						<ExternalLink size={18} color={colors.primary} />
					</TouchableOpacity>
				</View>

				{/* Fullscreen Map */}
				<View surface="transparent" style={styles.mapArea}>
					<MapLibre
						markers={[
							{
								coordinate: location,
								children: (
									<View surface="transparent" style={styles.markerContainer}>
										<Ionicons
											name="location"
											color={colors.primary}
											size={36}
										/>
									</View>
								),
							},
						]}
						camera={{
							zoomLevel: 15,
							centerCoordinate: location,
						}}
						locked={false}
					/>
				</View>

				{/* Floating Bottom Card */}
				<View
					surface="surface"
					style={[
						styles.bottomCard,
						{
							borderTopColor: colors.border,
							paddingBottom: Math.max(insets.bottom, 16),
							backgroundColor: colors.surface,
						},
					]}
				>
					<View surface="transparent" style={styles.locationInfoRow}>
						<View
							surface="transparent"
							style={[
								styles.iconCircle,
								{ backgroundColor: colors.primary + "18" },
							]}
						>
							<MapPin size={20} color={colors.primary} />
						</View>
						<View surface="transparent" style={styles.infoContent}>
							<Text
								style={[styles.locationName, { color: colors.text }]}
								numberOfLines={1}
							>
								{title}
							</Text>
							{!!address && (
								<Text
									variant="muted"
									style={styles.addressText}
									numberOfLines={2}
								>
									{address}
								</Text>
							)}
							<Text variant="caption" style={{ color: colors.textMuted }}>
								Tọa độ: {location.latitude.toFixed(6)},{" "}
								{location.longitude.toFixed(6)}
							</Text>
						</View>
					</View>

					<Button
						variant="default"
						size="default"
						label="Mở trong ứng dụng bản đồ"
						icon={<ExternalLink size={16} color="#FFFFFF" />}
						onPress={() => openExternalMapApp(location, title)}
						style={styles.deepLinkBtn}
					/>
				</View>
			</View>
		</ModalUI>
	);
}

const styles = StyleSheet.create({
	fullscreenContainer: {
		flex: 1,
		position: "relative",
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 16,
		paddingVertical: 10,
		borderBottomWidth: 1,
		zIndex: 10,
		gap: 12,
	},
	backButton: {
		width: 38,
		height: 38,
		borderRadius: 19,
		alignItems: "center",
		justifyContent: "center",
	},
	headerTitleWrap: {
		flex: 1,
		gap: 2,
	},
	headerTitle: {
		fontSize: 16,
		fontWeight: "700",
	},
	headerActionBtn: {
		width: 38,
		height: 38,
		borderRadius: 19,
		alignItems: "center",
		justifyContent: "center",
	},
	mapArea: {
		flex: 1,
		width: "100%",
	},
	markerContainer: {
		alignItems: "center",
		justifyContent: "center",
		transform: [{ translateY: -14 }],
	},
	bottomCard: {
		borderTopWidth: 1,
		paddingHorizontal: 16,
		paddingTop: 16,
		gap: 14,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: -3,
			opacity: 0.08,
			blur: 8,
		}),
	},
	locationInfoRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 12,
	},
	iconCircle: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	infoContent: {
		flex: 1,
		gap: 2,
	},
	locationName: {
		fontSize: 15,
		fontWeight: "700",
	},
	addressText: {
		fontSize: 13,
		lineHeight: 18,
	},
	deepLinkBtn: {
		width: "100%",
	},
});
