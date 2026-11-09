import { FontAwesome5 } from "@expo/vector-icons"; // or your icon library
import { router } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import NoJobsMascot from "@/components/mascot/no-jobs-mascot";
import { Text } from "@/components/ui/font-text";

export default function NoShiftScreen() {
	const { t } = useTranslation();
	return (
		<View style={styles.container}>
			<View style={styles.iconContainer}>
				<NoJobsMascot />
			</View>
			<Text style={styles.title}>{t("screens.noShifts.title")}</Text>
			<Text style={styles.description}>
				{t("screens.noShifts.description")}
			</Text>
			<Text style={styles.suggestion}>{t("screens.noShifts.suggestion")}</Text>

			<TouchableOpacity
				style={styles.alertButton}
				onPress={() => router.push("/alerts")}
			>
				<FontAwesome5
					name="bell"
					size={16}
					color="#007AFF"
					style={styles.bellIcon}
				/>
				<Text style={styles.alertButtonText}>
					{t("screens.noShifts.alertButton")}
				</Text>
			</TouchableOpacity>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		paddingVertical: 60,
	},
	iconContainer: {
		marginBottom: 12,
	},
	title: {
		fontSize: 22,
		fontWeight: "700",
		color: "#333",
		marginBottom: 12,
		textAlign: "center",
	},
	description: {
		fontSize: 16,
		color: "#666",
		textAlign: "center",
		marginBottom: 8,
		lineHeight: 22,
	},
	suggestion: {
		fontSize: 14,
		color: "#999",
		textAlign: "center",
		lineHeight: 20,
	},
	alertButton: {
		marginTop: 24,
		flexDirection: "row",
		alignItems: "center",
		paddingVertical: 12,
		paddingHorizontal: 20,
		backgroundColor: "#F0F8FF",
		borderRadius: 10,
		borderWidth: 1,
		borderColor: "#007AFF",
	},
	bellIcon: {
		marginRight: 8,
	},
	alertButtonText: {
		fontSize: 16,
		fontWeight: "600",
		color: "#007AFF",
	},
});
