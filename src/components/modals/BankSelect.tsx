import { Search, X } from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import {
	ActivityIndicator,
	FlatList,
	Image,
	Pressable,
	StyleSheet,
	TextInput,
	View,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Bank } from "@/common/interfaces/Bank";
import { Text } from "@/components/ui/font-text";
import { useBanks } from "@/features/bank-account/bank-account.query";
import { useKeyboard } from "@/hooks/contexts/keyboard.context";
import { type Colors, useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import ModalUI from "../ui/modal";

interface BankSelectModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	onSelect: (bank: Bank) => void;
	selected?: Bank | null;
}

const BankSelectModal = ({
	visible,
	onVisibleChange,
	onSelect,
	selected,
}: BankSelectModalProps) => {
	const { t } = useTranslate("view:bankAccounts.");
	const { colors, isDark } = useTheme();
	const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
	// Read the first time the picker is shown, then kept for the session.
	const directory = useBanks(visible);
	const banks = directory.data ?? [];
	const [query, setQuery] = useState("");
	const loading = directory.data === undefined && !directory.isError;
	const inputRef = useRef<TextInputInstance>(null);
	const insets = useSafeAreaInsets();
	// Android runs in pan mode and iOS overlays the keyboard, so neither shrinks
	// the list for us: it gets a spacer of the same height instead, which keeps
	// every bank scrollable into view while typing.
	const { keyboardHeight } = useKeyboard();
	const keyboardSpacer = useAnimatedStyle(() => ({
		height: keyboardHeight.value,
	}));

	const filtered = query.trim()
		? banks.filter(
				(b) =>
					b.name.toLowerCase().includes(query.toLowerCase()) ||
					b.shortName.toLowerCase().includes(query.toLowerCase()) ||
					String(b.bin).includes(query),
			)
		: banks;

	const handleSelect = (bank: Bank) => {
		onSelect(bank);
		onVisibleChange(false);
		setQuery("");
	};

	return (
		<ModalUI
			visible={visible}
			onVisibleChange={onVisibleChange}
			mode="fullscreen"
		>
			{/* Header */}
			<View style={styles.header}>
				<Text style={styles.title}>{t("selectBankTitle")}</Text>
				<Pressable
					onPress={() => {
						onVisibleChange(false);
						setQuery("");
					}}
					hitSlop={12}
					style={styles.closeBtn}
				>
					<X size={20} color={colors.textMuted} />
				</Pressable>
			</View>

			{/* Search */}
			<View style={styles.searchRow}>
				<Search size={16} color={colors.textMuted} style={styles.searchIcon} />
				<TextInput
					ref={inputRef}
					style={styles.searchInput}
					placeholder={t("searchPlaceholder")}
					placeholderTextColor={colors.textMuted}
					value={query}
					onChangeText={setQuery}
					autoCorrect={false}
					clearButtonMode="while-editing"
				/>
			</View>

			{/* List */}
			{loading ? (
				<ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
			) : (
				<FlatList
					data={filtered}
					keyExtractor={(item) => String(item.bin)}
					keyboardShouldPersistTaps="handled"
					// Scrolling the list puts the keyboard away, so the whole list is
					// reachable without first tapping elsewhere.
					keyboardDismissMode="on-drag"
					contentContainerStyle={[
						styles.listContent,
						{ paddingBottom: insets.bottom + 24 },
					]}
					ListFooterComponent={<Animated.View style={keyboardSpacer} />}
					renderItem={({ item }) => {
						const isSelected = selected?.bin === item.bin;
						return (
							<Pressable
								style={[styles.item, isSelected && styles.itemSelected]}
								onPress={() => handleSelect(item)}
							>
								<Image
									source={{ uri: item.logo }}
									style={styles.logo}
									resizeMode="contain"
								/>
								<View style={styles.itemText}>
									<Text style={styles.itemName} numberOfLines={1}>
										{item.shortName}
									</Text>
									<Text style={styles.itemSub} numberOfLines={1}>
										{item.name}
									</Text>
								</View>
								{isSelected && <View style={styles.selectedDot} />}
							</Pressable>
						);
					}}
					ListEmptyComponent={
						<Text style={styles.empty}>{t("noBankMatch", { query })}</Text>
					}
				/>
			)}
		</ModalUI>
	);
};

export default BankSelectModal;

const makeStyles = (colors: Colors, isDark: boolean) =>
	StyleSheet.create({
		header: {
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "space-between",
			paddingHorizontal: 20,
			paddingTop: 8,
			paddingBottom: 12,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
		title: {
			fontSize: 17,
			fontWeight: "600",
			color: colors.text,
		},
		closeBtn: {
			padding: 4,
		},
		searchRow: {
			flexDirection: "row",
			alignItems: "center",
			margin: 16,
			paddingHorizontal: 12,
			backgroundColor: isDark ? colors.surface : "#ffffff",
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 12,
			height: 44,
		},
		searchIcon: {
			marginRight: 8,
		},
		searchInput: {
			flex: 1,
			fontSize: 15,
			color: colors.text,
		},
		listContent: {
			paddingHorizontal: 16,
			paddingBottom: 24,
		},
		item: {
			flexDirection: "row",
			alignItems: "center",
			paddingVertical: 12,
			paddingHorizontal: 12,
			borderRadius: 12,
			marginBottom: 4,
		},
		itemSelected: {
			backgroundColor: colors.primarySubtle,
		},
		logo: {
			width: 40,
			height: 40,
			borderRadius: 8,
			backgroundColor: colors.surface,
			marginRight: 12,
		},
		itemText: {
			flex: 1,
		},
		itemName: {
			fontSize: 15,
			fontWeight: "600",
			color: colors.text,
		},
		itemSub: {
			fontSize: 12,
			color: colors.textMuted,
			marginTop: 2,
		},
		selectedDot: {
			width: 10,
			height: 10,
			borderRadius: 5,
			backgroundColor: colors.primary,
			marginLeft: 8,
		},
		empty: {
			textAlign: "center",
			marginTop: 40,
			color: colors.textMuted,
			fontSize: 14,
		},
	});
