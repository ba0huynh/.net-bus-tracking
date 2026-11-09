import React, { useEffect, useRef } from "react";
import {
	Animated,
	Image,
	StyleSheet,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { USE_NATIVE_DRIVER } from "@/common/constants/animation";
import { shadow } from "@/common/styles/shadow";

// Basic Pin Marker
export const BasicMarker = ({
	color = "#FF4444",
	size = 40,
	onPress,
}: {
	color?: string;
	size?: number;
	onPress?: () => void;
}) => (
	<TouchableOpacity
		onPress={onPress}
		style={[styles.markerContainer, { width: size, height: size * 1.5 }]}
		activeOpacity={0.7}
	>
		<Svg width={size} height={size * 1.5} viewBox="0 0 24 36">
			<Path
				d="M12 0C5.373 0 0 5.373 0 12c0 9 12 24 12 24s12-15 12-24c0-6.627-5.373-12-12-12z"
				fill={color}
			/>
			<Circle cx="12" cy="12" r="4" fill="white" />
		</Svg>
	</TouchableOpacity>
);
export const Marker = () => <View style={styles.marker} />;

// Pulse Marker
export const PulseMarker = ({
	color = "#3B82F6",
	size = 40,
	onPress,
}: {
	color?: string;
	size?: number;
	onPress?: () => void;
}) => {
	const pulseAnim = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		Animated.loop(
			Animated.sequence([
				Animated.timing(pulseAnim, {
					toValue: 1,
					duration: 2000,
					useNativeDriver: USE_NATIVE_DRIVER,
				}),
			]),
		).start();
	}, [pulseAnim]);

	const scale = pulseAnim.interpolate({
		inputRange: [0, 1],
		outputRange: [0.8, 2],
	});

	const opacity = pulseAnim.interpolate({
		inputRange: [0, 1],
		outputRange: [0.6, 0],
	});

	return (
		<TouchableOpacity
			onPress={onPress}
			style={[styles.markerContainer, { width: size, height: size }]}
			activeOpacity={0.7}
		>
			<Animated.View
				style={[
					styles.pulseRing,
					{
						width: size,
						height: size,
						borderRadius: size / 2,
						backgroundColor: color,
						transform: [{ scale }],
						opacity,
					},
				]}
			/>
			<View
				style={[
					styles.pulseCore,
					{
						width: size * 0.6,
						height: size * 0.6,
						borderRadius: size * 0.3,
						backgroundColor: color,
						borderWidth: 4,
						borderColor: "white",
					},
				]}
			/>
		</TouchableOpacity>
	);
};

// Icon Marker (Text-based icon)
export const IconMarker = ({
	icon = "📍",
	color = "#10B981",
	bgColor = "#fff",
	size = 48,
	onPress,
}: {
	icon?: string;
	color?: string;
	bgColor?: string;
	size?: number;
	onPress?: () => void;
}) => (
	<TouchableOpacity
		onPress={onPress}
		style={[
			styles.iconMarker,
			{
				width: size,
				height: size,
				borderRadius: size / 2,
				backgroundColor: bgColor,
				borderColor: color,
				borderWidth: 4,
			},
		]}
		activeOpacity={0.7}
	>
		<Text style={{ fontSize: size * 0.5 }}>{icon}</Text>
	</TouchableOpacity>
);

// Number Badge Marker
export const NumberMarker = ({
	number = 1,
	color = "#8B5CF6",
	size = 40,
	onPress,
}: {
	number?: number;
	color?: string;
	size?: number;
	onPress?: () => void;
}) => (
	<TouchableOpacity
		onPress={onPress}
		style={[
			styles.numberMarker,
			{
				width: size,
				height: size,
				borderRadius: size / 2,
				backgroundColor: color,
			},
		]}
		activeOpacity={0.7}
	>
		<Text style={[styles.numberText, { fontSize: size * 0.4 }]}>{number}</Text>
	</TouchableOpacity>
);

// Cluster Marker
export const ClusterMarker = ({
	count = 5,
	color = "#F59E0B",
	size = 50,
	onPress,
}: {
	count?: number;
	color?: string;
	size?: number;
	onPress?: () => void;
}) => (
	<TouchableOpacity
		onPress={onPress}
		style={[styles.markerContainer, { width: size, height: size }]}
		activeOpacity={0.7}
	>
		<View
			style={[
				styles.clusterOuter,
				{
					width: size,
					height: size,
					borderRadius: size / 2,
					backgroundColor: color,
					opacity: 0.3,
				},
			]}
		/>
		<View
			style={[
				styles.clusterInner,
				{
					width: size * 0.7,
					height: size * 0.7,
					borderRadius: (size * 0.7) / 2,
					backgroundColor: color,
				},
			]}
		>
			<Text style={[styles.clusterText, { fontSize: size * 0.3 }]}>
				{count}
			</Text>
		</View>
	</TouchableOpacity>
);

// Card Marker
export const CardMarker = ({
	title = "Location",
	subtitle = "Address",
	color = "#EC4899",
	onPress,
}: {
	title?: string;
	subtitle?: string;
	color?: string;
	onPress?: () => void;
}) => (
	<TouchableOpacity
		onPress={onPress}
		style={styles.cardMarkerContainer}
		activeOpacity={0.7}
	>
		<View style={[styles.card, { borderTopColor: color }]}>
			<Text style={styles.cardTitle} numberOfLines={1}>
				{title}
			</Text>
			<Text style={styles.cardSubtitle} numberOfLines={2}>
				{subtitle}
			</Text>
		</View>
		<View style={[styles.cardPointer, { borderTopColor: color }]} />
	</TouchableOpacity>
);

// Bounce Marker
export const BounceMarker = ({
	color = "#EF4444",
	size = 40,
	onPress,
}: {
	color?: string;
	size?: number;
	onPress?: () => void;
}) => {
	const bounceAnim = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		Animated.loop(
			Animated.sequence([
				Animated.timing(bounceAnim, {
					toValue: -10,
					duration: 500,
					useNativeDriver: USE_NATIVE_DRIVER,
				}),
				Animated.timing(bounceAnim, {
					toValue: 0,
					duration: 500,
					useNativeDriver: USE_NATIVE_DRIVER,
				}),
			]),
		).start();
	}, [bounceAnim]);

	return (
		<TouchableOpacity
			onPress={onPress}
			style={[styles.markerContainer, { width: size, height: size * 1.5 }]}
			activeOpacity={0.7}
		>
			<Animated.View style={{ transform: [{ translateY: bounceAnim }] }}>
				<Svg width={size} height={size * 1.5} viewBox="0 0 24 36">
					<Path
						d="M12 0C5.373 0 0 5.373 0 12c0 9 12 24 12 24s12-15 12-24c0-6.627-5.373-12-12-12z"
						fill={color}
					/>
					<Circle cx="12" cy="12" r="5" fill="white" />
				</Svg>
			</Animated.View>
		</TouchableOpacity>
	);
};

// Shadow Marker
export const ShadowMarker = ({
	color = "#06B6D4",
	size = 40,
	onPress,
}: {
	color?: string;
	size?: number;
	onPress?: () => void;
}) => (
	<TouchableOpacity
		onPress={onPress}
		style={[styles.markerContainer, { width: size, height: size * 1.7 }]}
		activeOpacity={0.7}
	>
		<Svg width={size} height={size * 1.7} viewBox="0 0 24 40">
			<Ellipse cx="12" cy="38" rx="8" ry="2" fill="#000" opacity="0.2" />
			<Path
				d="M12 0C5.373 0 0 5.373 0 12c0 9 12 24 12 24s12-15 12-24c0-6.627-5.373-12-12-12z"
				fill={color}
			/>
			<Circle cx="12" cy="12" r="4" fill="white" />
		</Svg>
	</TouchableOpacity>
);

// Status Marker
export const StatusMarker = ({
	status = "active",
	color = "#22C55E",
	size = 40,
	onPress,
}: {
	status?: "active" | "inactive" | "warning" | "error";
	color?: string;
	size?: number;
	onPress?: () => void;
}) => {
	const statusColors = {
		active: "#22C55E",
		inactive: "#94A3B8",
		warning: "#F59E0B",
		error: "#EF4444",
	};

	return (
		<TouchableOpacity
			onPress={onPress}
			style={[styles.markerContainer, { width: size, height: size * 1.5 }]}
			activeOpacity={0.7}
		>
			<Svg width={size} height={size * 1.5} viewBox="0 0 24 36">
				<Path
					d="M12 0C5.373 0 0 5.373 0 12c0 9 12 24 12 24s12-15 12-24c0-6.627-5.373-12-12-12z"
					fill={color}
				/>
				<Circle cx="12" cy="12" r="4" fill="white" />
			</Svg>
			<View
				style={[
					styles.statusDot,
					{
						backgroundColor: statusColors[status],
						top: 0,
						right: 0,
					},
				]}
			/>
		</TouchableOpacity>
	);
};

// Image Marker
export const ImageMarker = ({
	imageUrl = "https://i.pravatar.cc/100",
	size = 48,
	onPress,
}: {
	imageUrl?: string;
	size?: number;
	onPress?: () => void;
}) => (
	<TouchableOpacity
		onPress={onPress}
		style={[styles.markerContainer, { width: size, height: size + 10 }]}
		activeOpacity={0.7}
	>
		<View style={styles.imageMarkerContainer}>
			<Image
				source={{ uri: imageUrl }}
				style={[
					styles.imageMarker,
					{
						width: size,
						height: size,
						borderRadius: size / 2,
					},
				]}
			/>
			<View style={styles.imagePointer} />
		</View>
	</TouchableOpacity>
);

const styles = StyleSheet.create({
	markerContainer: {
		alignItems: "center",
		justifyContent: "center",
	},
	pulseRing: {
		position: "absolute",
	},
	pulseCore: {
		position: "absolute",
	},
	iconMarker: {
		alignItems: "center",
		justifyContent: "center",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 2,
			opacity: 0.25,
			blur: 4,
			elevation: 5,
		}),
	},
	numberMarker: {
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 4,
		borderColor: "white",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 2,
			opacity: 0.25,
			blur: 4,
			elevation: 5,
		}),
	},
	numberText: {
		color: "white",
		fontWeight: "bold",
	},
	clusterOuter: {
		position: "absolute",
	},
	marker: {
		width: 12,
		height: 12,
		backgroundColor: "#EF4444",
		borderRadius: 6,
		borderWidth: 3,
		borderColor: "#FFFFFF",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 2,
			opacity: 0.3,
			blur: 3,
			elevation: 5,
		}),
	},
	clusterInner: {
		position: "absolute",
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 3,
		borderColor: "white",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 3,
			opacity: 0.3,
			blur: 5,
			elevation: 6,
		}),
	},
	clusterText: {
		color: "white",
		fontWeight: "bold",
	},
	cardMarkerContainer: {
		width: 200,
		alignItems: "center",
	},
	card: {
		backgroundColor: "white",
		borderRadius: 8,
		padding: 12,
		borderTopWidth: 4,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 2,
			opacity: 0.25,
			blur: 4,
			elevation: 5,
		}),
		width: "100%",
	},
	cardTitle: {
		fontSize: 14,
		fontWeight: "bold",
		color: "#111",
		marginBottom: 4,
	},
	cardSubtitle: {
		fontSize: 12,
		color: "#666",
	},
	cardPointer: {
		width: 0,
		height: 0,
		borderLeftWidth: 8,
		borderRightWidth: 8,
		borderTopWidth: 12,
		borderLeftColor: "transparent",
		borderRightColor: "transparent",
		marginTop: -1,
	},
	statusDot: {
		position: "absolute",
		width: 12,
		height: 12,
		borderRadius: 6,
		borderWidth: 2,
		borderColor: "white",
	},
	imageMarkerContainer: {
		alignItems: "center",
	},
	imageMarker: {
		borderWidth: 4,
		borderColor: "white",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 2,
			opacity: 0.25,
			blur: 4,
			elevation: 5,
		}),
	},
	imagePointer: {
		width: 0,
		height: 0,
		borderLeftWidth: 6,
		borderRightWidth: 6,
		borderTopWidth: 8,
		borderLeftColor: "transparent",
		borderRightColor: "transparent",
		borderTopColor: "white",
		marginTop: -2,
	},
});
