import { Check, Search } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	FlatList,
	StyleSheet,
	TextInput,
	TouchableOpacity,
	View,
} from "react-native";
import type { User } from "@/common/interfaces/User";
import { noShadow, shadow } from "@/common/styles/shadow";
import BottomSheet from "@/components/bottom-sheet";
import { Text } from "@/components/ui/font-text";
import { useDebounce } from "@/hooks/useDebounce";
import UserService from "@/services/user.service";

interface UserSearchModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	onAdd: (users: User[]) => Promise<void>;
}

const UserSearchModal = ({
	visible,
	onVisibleChange,
	onAdd,
}: UserSearchModalProps) => {
	const { t } = useTranslation();
	const [query, setQuery] = useState("");
	const q = useDebounce(query, 500);
	const [isSearching, setIsSearching] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [users, setUsers] = useState<User[]>([]);
	const [selected, setSelected] = useState<User[]>([]);

	useEffect(() => {
		if (!q.trim()) {
			setUsers([]);
			return;
		}
		(async () => {
			setIsSearching(true);
			const res = await UserService.search({ query: q });
			setUsers(res);
			setIsSearching(false);
		})();
	}, [q]);

	const toggleSelect = (user: User) => {
		setSelected((prev) =>
			prev.some((u) => u.id === user.id)
				? prev.filter((u) => u.id !== user.id)
				: [...prev, user],
		);
	};

	const handleAdd = async () => {
		if (selected.length === 0) return;
		setIsSubmitting(true);
		await onAdd(selected);
		setIsSubmitting(false);
		handleClose();
	};

	const handleClose = () => {
		setQuery("");
		setUsers([]);
		setSelected([]);
		onVisibleChange(false);
	};

	return (
		// BottomSheet rather than ModalUI's bottom-sheet mode: this one has an
		// autofocused input, and ModalUI clears the keyboard by translating the
		// sheet upwards, which leaves the backdrop showing through the gap it
		// vacates. BottomSheet grows its bottom padding instead, so its own
		// background keeps covering that space.
		<BottomSheet visible={visible} onDismiss={handleClose}>
			<View style={styles.container}>
				<Text style={styles.title}>{t("screens.userSearch.title")}</Text>

				{/* Search input */}
				<View style={styles.inputWrapper}>
					<Search size={16} color="#9CA3AF" style={styles.inputIcon} />
					<TextInput
						style={styles.input}
						placeholder={t("screens.userSearch.searchPlaceholder")}
						placeholderTextColor="#9CA3AF"
						value={query}
						onChangeText={setQuery}
						autoFocus
						autoCapitalize="none"
						keyboardType="email-address"
						returnKeyType="search"
					/>
					{isSearching && (
						<ActivityIndicator
							size="small"
							color="#9CA3AF"
							style={styles.inputSpinner}
						/>
					)}
				</View>

				{/* Results */}
				{users.length > 0 && (
					<FlatList
						data={users}
						keyExtractor={(item) => item.id}
						style={styles.results}
						keyboardShouldPersistTaps="handled"
						ItemSeparatorComponent={() => <View style={styles.separator} />}
						renderItem={({ item }) => {
							const isSelected = selected.some((u) => u.id === item.id);
							return (
								<TouchableOpacity
									style={[
										styles.resultItem,
										isSelected && styles.resultItemSelected,
									]}
									onPress={() => toggleSelect(item)}
									activeOpacity={0.7}
								>
									<View style={styles.resultAvatar}>
										<Text style={styles.resultAvatarText}>
											{item.name.charAt(0).toUpperCase()}
										</Text>
									</View>
									<View style={styles.resultInfo}>
										<Text style={styles.resultName}>{item.name}</Text>
										{/* <Text style={styles.resultEmail}>{item.email}</Text> */}
									</View>
									<View
										style={[
											styles.checkbox,
											isSelected && styles.checkboxSelected,
										]}
									>
										{isSelected && <Check size={12} color="#fff" />}
									</View>
								</TouchableOpacity>
							);
						}}
					/>
				)}

				{/* Empty state */}
				{!isSearching && q.trim().length > 0 && users.length === 0 && (
					<Text style={styles.noResults}>
						{t("screens.userSearch.noUsersFound", { query: q })}
					</Text>
				)}

				{/* Confirm */}
				<TouchableOpacity
					style={[
						styles.confirmButton,
						(selected.length === 0 || isSubmitting) &&
							styles.confirmButtonDisabled,
					]}
					onPress={handleAdd}
					disabled={selected.length === 0 || isSubmitting}
					activeOpacity={0.8}
				>
					{isSubmitting ? (
						<ActivityIndicator size="small" color="#fff" />
					) : (
						<Text style={styles.confirmButtonText}>
							{selected.length > 0
								? t("screens.userSearch.addMembers", { count: selected.length })
								: t("screens.userSearch.addMember")}
						</Text>
					)}
				</TouchableOpacity>
			</View>
		</BottomSheet>
	);
};

export default UserSearchModal;

const styles = StyleSheet.create({
	container: {
		paddingHorizontal: 20,
		paddingTop: 8,
		paddingBottom: 16,
		gap: 12,
	},
	title: {
		fontSize: 17,
		fontWeight: "700",
		color: "#111827",
		marginBottom: 4,
	},
	inputWrapper: {
		flexDirection: "row",
		alignItems: "center",
		height: 48,
		backgroundColor: "#ffffff",
		borderWidth: 1,
		borderColor: "#E5E7EB",
		borderRadius: 12,
		paddingHorizontal: 14,
		gap: 8,
	},
	inputIcon: {
		flexShrink: 0,
	},
	input: {
		flex: 1,
		fontSize: 15,
		color: "#111827",
	},
	inputSpinner: {
		flexShrink: 0,
	},
	results: {
		maxHeight: 240,
		borderWidth: 1,
		borderColor: "#E5E7EB",
		borderRadius: 12,
		backgroundColor: "#fff",
	},
	separator: {
		height: 1,
		backgroundColor: "#F3F4F6",
		marginHorizontal: 14,
	},
	resultItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 12,
		paddingHorizontal: 14,
	},
	resultItemSelected: {
		backgroundColor: "#EFF6FF",
	},
	resultAvatar: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: "#DBEAFE",
		alignItems: "center",
		justifyContent: "center",
	},
	resultAvatarText: {
		fontSize: 14,
		fontWeight: "700",
		color: "#3B82F6",
	},
	resultInfo: {
		flex: 1,
	},
	resultName: {
		fontSize: 14,
		fontWeight: "600",
		color: "#111827",
	},
	resultEmail: {
		fontSize: 12,
		color: "#6B7280",
		marginTop: 1,
	},
	checkbox: {
		width: 20,
		height: 20,
		borderRadius: 6,
		borderWidth: 1.5,
		borderColor: "#D1D5DB",
		alignItems: "center",
		justifyContent: "center",
	},
	checkboxSelected: {
		backgroundColor: "#3B82F6",
		borderColor: "#3B82F6",
	},
	noResults: {
		fontSize: 13,
		color: "#9CA3AF",
		textAlign: "center",
		paddingVertical: 8,
	},
	confirmButton: {
		height: 48,
		backgroundColor: "#3B82F6",
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
		...shadow({
			color: "#3B82F6",
			offsetX: 0,
			offsetY: 4,
			opacity: 0.3,
			blur: 8,
			elevation: 4,
		}),
	},
	confirmButtonDisabled: {
		backgroundColor: "#93C5FD",
		...noShadow,
	},
	confirmButtonText: {
		fontSize: 15,
		fontWeight: "700",
		color: "#fff",
	},
});
