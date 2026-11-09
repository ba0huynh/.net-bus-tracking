import { router } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function JobNotFoundScreen() {
	return (
		<View style={styles.container}>
			<View style={styles.content}>
				<View style={styles.iconContainer}>
					<Text style={styles.icon}>🔍</Text>
				</View>

				<Text style={styles.title}>Job Not Found</Text>

				<Text style={styles.description}>
					We couldn&apos;t find the job you&apos;re looking for. It may have
					been removed or the link might be incorrect.
				</Text>

				<TouchableOpacity
					style={styles.primaryButton}
					onPress={() => router.push("/")}
				>
					<Text style={styles.primaryButtonText}>Browse Jobs</Text>
				</TouchableOpacity>

				<TouchableOpacity
					style={styles.secondaryButton}
					onPress={() => router.back()}
				>
					<Text style={styles.secondaryButtonText}>Go Back</Text>
				</TouchableOpacity>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: "#f8f9fa",
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
	},
	content: {
		alignItems: "center",
		maxWidth: 400,
		width: "100%",
	},
	iconContainer: {
		width: 120,
		height: 120,
		borderRadius: 60,
		backgroundColor: "#e9ecef",
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 24,
	},
	icon: {
		fontSize: 56,
	},
	title: {
		fontSize: 28,
		fontWeight: "700",
		color: "#212529",
		marginBottom: 12,
		textAlign: "center",
	},
	description: {
		fontSize: 16,
		color: "#6c757d",
		textAlign: "center",
		lineHeight: 24,
		marginBottom: 32,
	},
	primaryButton: {
		backgroundColor: "#007bff",
		paddingVertical: 14,
		paddingHorizontal: 32,
		borderRadius: 8,
		width: "100%",
		marginBottom: 12,
	},
	primaryButtonText: {
		color: "#ffffff",
		fontSize: 16,
		fontWeight: "600",
		textAlign: "center",
	},
	secondaryButton: {
		backgroundColor: "transparent",
		paddingVertical: 14,
		paddingHorizontal: 32,
		borderRadius: 8,
		width: "100%",
		borderWidth: 1,
		borderColor: "#dee2e6",
	},
	secondaryButtonText: {
		color: "#495057",
		fontSize: 16,
		fontWeight: "600",
		textAlign: "center",
	},
});
