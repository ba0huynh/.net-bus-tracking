import { Send, X } from "lucide-react-native";
import { useState } from "react";
import {
	KeyboardAvoidingView,
	Modal,
	Platform,
	StyleSheet,
	TextInput,
} from "react-native";
import { sendSlackMessage } from "@/common/functions/sendSlackMessage";
import { useTheme } from "@/hooks/contexts/theme.context";
import DismissKeyboard from "../dismiss-keyboard";
import { Button } from "../ui/button";
import Text from "../ui/text";
import View from "../ui/view";

interface FeedbackModalProps {
	visible: boolean;
	onClose: () => void;
}

export const FeedbackModal = ({ visible, onClose }: FeedbackModalProps) => {
	const { colors, isDark } = useTheme();
	const [text, setText] = useState("");
	// 1. Internal loading state
	const [loading, setLoading] = useState(false);

	const handleSubmit = async () => {
		if (!text.trim()) return;

		setLoading(true);
		try {
			await sendSlackMessage({ text });
			setText(""); // Clear text on success
			onClose(); // Close modal
		} catch (error) {
			console.error("Feedback failed:", error);
			// Optional: Add an alert here to notify the user
		} finally {
			setLoading(false);
		}
	};

	return (
		<Modal
			visible={visible}
			animationType="slide"
			presentationStyle="fullScreen"
			onRequestClose={onClose}
		>
			<DismissKeyboard>
				<View
					style={[styles.container, { backgroundColor: colors.background }]}
				>
					{/* Header */}
					<View style={styles.header}>
						<Button
							variant="ghost"
							size="icon"
							onPress={onClose}
							disabled={loading} // Prevent closing while sending
							icon={<X size={24} color={colors.text} />}
						/>
						<Text style={styles.headerTitle}>Feedback</Text>
						<View style={{ width: 40 }} />
					</View>

					<KeyboardAvoidingView
						behavior={Platform.OS === "ios" ? "padding" : "height"}
						style={styles.content}
					>
						<View style={styles.inputWrapper}>
							<Text style={styles.label}>How can we improve JobFling?</Text>
							<TextInput
								style={[
									styles.input,
									{
										color: colors.text,
										backgroundColor: isDark ? colors.surface : "#ffffff",
										borderColor: colors.border,
									},
								]}
								placeholder="Share your thoughts with us..."
								placeholderTextColor="#9ca3af"
								multiline
								textAlignVertical="top"
								autoFocus
								editable={!loading} // Disable input while loading
								value={text}
								onChangeText={setText}
							/>
						</View>

						<Button
							label="Submit Feedback"
							variant="default"
							size="lg"
							loading={loading} // 2. Pass the internal loading state here
							disabled={!text.trim() || loading}
							onPress={handleSubmit}
							icon={<Send size={18} color="#fff" />}
							style={styles.submitBtn}
						/>
					</KeyboardAvoidingView>
				</View>
			</DismissKeyboard>
		</Modal>
	);
};

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingTop: Platform.OS === "ios" ? 60 : 20,
		paddingBottom: 10,
	},
	headerTitle: {
		fontSize: 18,
		fontWeight: "700",
	},
	content: {
		flex: 1,
		padding: 24,
		justifyContent: "space-between",
		// A form, not a banner: on a desktop window the box and button stretched
		// the full width of the screen.
		width: "100%",
		maxWidth: 640,
		alignSelf: "center",
	},
	inputWrapper: {
		flex: 1,
	},
	label: {
		fontSize: 24,
		fontWeight: "800",
		marginBottom: 20,
		lineHeight: 32,
	},
	input: {
		flex: 0.6,
		borderRadius: 16,
		padding: 20,
		fontSize: 16,
		borderWidth: 1,
	},
	submitBtn: {
		marginBottom: Platform.OS === "ios" ? 40 : 20,
		width: "100%",
	},
});
