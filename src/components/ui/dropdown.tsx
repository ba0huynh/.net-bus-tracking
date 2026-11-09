import React from "react";
import {
	Dimensions,
	FlatList,
	Modal,
	Pressable,
	StyleSheet,
	TouchableOpacity,
	View,
} from "react-native";
import { Text } from "@/components/ui/font-text";

export interface DropdownOption {
	label: string;
	value: string;
	disabled?: boolean;
}

interface DropdownProps {
	options: DropdownOption[];
	value?: string;
	onValueChange: (value: string) => void;
	placeholder?: string;
	disabled?: boolean;
	maxHeight?: number;
	style?: object;
}

export default function Dropdown({
	options,
	value,
	onValueChange,
	placeholder = "Select an option",
	disabled,
	maxHeight = 300,
	style,
}: DropdownProps) {
	const [open, setOpen] = React.useState(false);
	const selected = options.find((o) => o.value === value);

	const handleSelect = (option: DropdownOption) => {
		if (option.disabled) return;
		onValueChange(option.value);
		setOpen(false);
	};

	return (
		<View style={[styles.root, style]}>
			<TouchableOpacity
				activeOpacity={0.7}
				disabled={disabled}
				onPress={() => setOpen(true)}
				style={[styles.trigger, disabled && styles.disabled]}
			>
				<Text
					style={[styles.triggerText, !selected && styles.placeholderText]}
					numberOfLines={1}
				>
					{selected ? selected.label : placeholder}
				</Text>
				<View style={[styles.chevron, open && styles.chevronOpen]} />
			</TouchableOpacity>

			<Modal
				visible={open}
				transparent
				animationType="fade"
				onRequestClose={() => setOpen(false)}
			>
				<Pressable style={styles.overlay} onPress={() => setOpen(false)}>
					<Pressable style={[styles.content, { maxHeight }]} onPress={() => {}}>
						<FlatList
							data={options}
							keyExtractor={(item) => item.value}
							renderItem={({ item }) => {
								const checked = item.value === value;
								return (
									<TouchableOpacity
										onPress={() => handleSelect(item)}
										disabled={item.disabled}
										activeOpacity={0.7}
										style={[
											styles.optionRow,
											checked && styles.optionRowChecked,
											item.disabled && styles.disabled,
										]}
									>
										<Text
											style={[
												styles.optionText,
												checked && styles.optionTextChecked,
											]}
										>
											{item.label}
										</Text>
										{checked && <View style={styles.checkDot} />}
									</TouchableOpacity>
								);
							}}
							ItemSeparatorComponent={() => <View style={styles.separator} />}
						/>
					</Pressable>
				</Pressable>
			</Modal>
		</View>
	);
}

const SCREEN_WIDTH = Dimensions.get("window").width;

const styles = StyleSheet.create({
	root: {
		width: "100%",
	},
	trigger: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		height: 44,
		paddingHorizontal: 12,
		borderWidth: 1,
		borderColor: "#e2e8f0",
		borderRadius: 8,
		backgroundColor: "#ffffff",
	},
	triggerText: {
		fontSize: 15,
		color: "#0f172a",
		flexShrink: 1,
	},
	placeholderText: {
		color: "#94a3b8",
	},
	chevron: {
		width: 8,
		height: 8,
		borderRightWidth: 2,
		borderBottomWidth: 2,
		borderColor: "#64748b",
		transform: [{ rotate: "45deg" }],
		marginLeft: 8,
	},
	chevronOpen: {
		transform: [{ rotate: "-135deg" }],
	},
	disabled: {
		opacity: 0.5,
	},
	overlay: {
		flex: 1,
		backgroundColor: "rgba(15, 23, 42, 0.4)",
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
	},
	content: {
		width: Math.min(SCREEN_WIDTH - 48, 400),
		backgroundColor: "#ffffff",
		borderRadius: 12,
		paddingVertical: 4,
		overflow: "hidden",
	},
	optionRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 12,
		paddingHorizontal: 16,
	},
	optionRowChecked: {
		backgroundColor: "#f0f9ff",
	},
	optionText: {
		fontSize: 15,
		color: "#0f172a",
	},
	optionTextChecked: {
		color: "#0284c7",
		fontWeight: "600",
	},
	checkDot: {
		height: 8,
		width: 8,
		borderRadius: 4,
		backgroundColor: "#0284c7",
	},
	separator: {
		height: StyleSheet.hairlineWidth,
		backgroundColor: "#e2e8f0",
	},
});
