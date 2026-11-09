import { router } from "expo-router";
import { ChevronRight, Search, UserX } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	FlatList,
	StyleSheet,
	TextInput,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import env from "@/../env";
import DesktopBackBar from "@/components/desktop-back-bar";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import { useDebounce } from "@/hooks/useDebounce";
import api from "@/utils/api";

type Contact = {
	id: string;
	name: string;
	username: string;
	image: string;
	allowDirectMessages: boolean;
};

/** The server ignores anything shorter, so the screen does not ask. */
const MIN_QUERY_LENGTH = 2;

/**
 * Find someone by username or email and open a chat with them.
 *
 * Opening goes through `/chat/join/:userId`, which reuses the private chat if
 * there already is one — searching someone you already talk to lands in that
 * conversation, not a second one.
 */
export default function ChatFindUserView() {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();

	const [query, setQuery] = useState("");
	const debounced = useDebounce(query, 400);
	const [results, setResults] = useState<Contact[] | null>(null);
	const [isSearching, setIsSearching] = useState(false);
	const [hasFailed, setHasFailed] = useState(false);
	/** Answers can arrive out of order; only the latest search may set results. */
	const requestIdRef = useRef(0);

	useEffect(() => {
		const term = debounced.trim();
		if (term.replace(/^@/, "").length < MIN_QUERY_LENGTH) {
			setResults(null);
			setIsSearching(false);
			return;
		}
		const requestId = ++requestIdRef.current;
		setIsSearching(true);
		setHasFailed(false);
		api
			.fetch(`${env.API_URL}/users/search-contacts`, {
				method: "GET",
				params: { query: term },
				silentMessage: true,
			})
			.then(async (res) => {
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				return (await res.json()) as Contact[];
			})
			.then((contacts) => {
				if (requestId === requestIdRef.current) setResults(contacts);
			})
			.catch(() => {
				if (requestId !== requestIdRef.current) return;
				setResults([]);
				setHasFailed(true);
			})
			.finally(() => {
				if (requestId === requestIdRef.current) setIsSearching(false);
			});
	}, [debounced]);

	const tooShort = query.trim().replace(/^@/, "").length < MIN_QUERY_LENGTH;

	return (
		<View
			style={[
				styles.container,
				// iOS gets the stack header; Android clears the status bar itself.
				{ paddingTop: isIOS ? 8 : insets.top + 8 },
			]}
		>
			<DesktopBackBar />
			<Text variant="subheading" style={styles.title}>
				{t("screens.chat.findUser.title")}
			</Text>
			<Text variant="muted" style={styles.subtitle}>
				{t("screens.chat.findUser.subtitle")}
			</Text>

			<View
				surface="transparent"
				style={[
					styles.inputWrapper,
					{ backgroundColor: isDark ? colors.surface : "#ffffff", borderColor: colors.border },
				]}
			>
				<Search size={18} color={colors.textMuted} />
				<TextInput
					style={[styles.input, { color: colors.text }]}
					placeholder={t("screens.chat.findUser.placeholder")}
					placeholderTextColor={colors.textMuted}
					value={query}
					onChangeText={setQuery}
					autoFocus
					autoCapitalize="none"
					autoCorrect={false}
					keyboardType="email-address"
					returnKeyType="search"
				/>
				{isSearching && (
					<ActivityIndicator size="small" color={colors.textMuted} />
				)}
			</View>

			<FlatList
				data={results ?? []}
				keyExtractor={(item) => item.id}
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
				ListEmptyComponent={
					tooShort ? (
						<Text variant="muted" style={styles.hint}>
							{t("screens.chat.findUser.hint")}
						</Text>
					) : results && !isSearching ? (
						<View surface="transparent" style={styles.empty}>
							<UserX size={32} color={colors.textMuted} />
							<Text variant="muted" style={styles.hint}>
								{hasFailed
									? t("screens.chat.findUser.failed")
									: t("screens.chat.findUser.noResults", {
											query: query.trim(),
										})}
							</Text>
						</View>
					) : undefined
				}
				renderItem={({ item }) => (
					<TouchableOpacity
						activeOpacity={0.7}
						onPress={() => router.replace(`/chat/join/${item.id}`)}
						style={[styles.row, { borderBottomColor: colors.border }]}
					>
						<Image source={item.image} style={styles.avatar} />
						<View surface="transparent" style={styles.rowInfo}>
							<Text style={styles.name} numberOfLines={1}>
								{item.name}
							</Text>
							<Text variant="muted" style={styles.username} numberOfLines={1}>
								@{item.username}
							</Text>
							{!item.allowDirectMessages && (
								<Text variant="muted" style={styles.note}>
									{t("screens.chat.findUser.noDirectMessages")}
								</Text>
							)}
						</View>
						<ChevronRight size={18} color={colors.textMuted} />
					</TouchableOpacity>
				)}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		width: "100%",
		maxWidth: 760,
		alignSelf: "center",
		paddingHorizontal: 16,
	},
	title: { fontSize: 22, fontWeight: "700" },
	subtitle: { fontSize: 13, marginTop: 4, marginBottom: 14 },
	inputWrapper: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		height: 48,
		borderRadius: 12,
		borderWidth: StyleSheet.hairlineWidth,
		paddingHorizontal: 14,
		marginBottom: 8,
	},
	input: { flex: 1, fontSize: 16, height: "100%" },
	hint: { textAlign: "center", fontSize: 14, marginTop: 24, lineHeight: 20 },
	empty: { alignItems: "center", marginTop: 32, gap: 4 },
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 12,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	avatar: { width: 44, height: 44, borderRadius: 22 },
	rowInfo: { flex: 1 },
	name: { fontSize: 16, fontWeight: "600" },
	username: { fontSize: 13, marginTop: 1 },
	note: { fontSize: 12, marginTop: 2, fontStyle: "italic" },
});
