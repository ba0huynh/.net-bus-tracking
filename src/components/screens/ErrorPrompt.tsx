import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { shadow } from "@/common/styles/shadow";
import { Text } from "@/components/ui/font-text";

interface ErrorPromptScreenProps {
	title?: string;
	message?: string;
	onRetry?: () => void;
	retryButtonText?: string;
	showRetryButton?: boolean;
	icon?: string;
}

export default function ErrorPromptScreen({
	title = "Đã có lỗi xảy ra",
	message = "Không thể tải dữ liệu. Vui lòng thử lại sau.",
	onRetry,
	retryButtonText = "Thử lại",
	showRetryButton = true,
	icon = "⚠️",
}: ErrorPromptScreenProps) {
	return (
		<View style={styles.container}>
			<View style={styles.content}>
				{/* Icon */}
				<View style={styles.iconContainer}>
					<Text style={styles.icon}>{icon}</Text>
				</View>

				{/* Title */}
				<Text style={styles.title}>{title}</Text>

				{/* Message */}
				<Text style={styles.message}>{message}</Text>

				{/* Retry Button */}
				{showRetryButton && onRetry && (
					<Pressable
						style={({ pressed }) => [
							styles.retryButton,
							pressed && styles.retryButtonPressed,
						]}
						onPress={onRetry}
					>
						<Text style={styles.retryButtonText}>{retryButtonText}</Text>
					</Pressable>
				)}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: "#F3F4F6",
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
	},
	content: {
		width: "100%",
		maxWidth: 400,
		alignItems: "center",
	},
	iconContainer: {
		width: 80,
		height: 80,
		borderRadius: 40,
		backgroundColor: "#FEE2E2",
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 24,
	},
	icon: {
		fontSize: 40,
	},
	title: {
		fontSize: 24,
		fontWeight: "bold",
		color: "#111827",
		marginBottom: 12,
		textAlign: "center",
	},
	message: {
		fontSize: 16,
		color: "#6B7280",
		textAlign: "center",
		lineHeight: 24,
		marginBottom: 32,
	},
	retryButton: {
		width: "100%",
		backgroundColor: "#EF4444",
		paddingVertical: 16,
		paddingHorizontal: 32,
		borderRadius: 12,
		alignItems: "center",
		...shadow({
			color: "#EF4444",
			offsetX: 0,
			offsetY: 4,
			opacity: 0.3,
			blur: 8,
			elevation: 4,
		}),
	},
	retryButtonPressed: {
		backgroundColor: "#DC2626",
		transform: [{ scale: 0.98 }],
	},
	retryButtonText: {
		fontSize: 16,
		fontWeight: "bold",
		color: "#FFFFFF",
	},
});
