import { router } from "expo-router";
import {
	ChevronLeft,
	ClipboardPaste,
	Copy,
	FlaskConical,
	KeyRound,
	Plus,
	Trash2,
	UserRoundCheck,
	Users,
} from "lucide-react-native";
import { useRef } from "react";
import type { ScrollViewInstance } from "react-native";
import {
	ActivityIndicator,
	type LayoutChangeEvent,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useKeyboard } from "@/hooks/contexts/keyboard.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import useDevAccountView, {
	accountTitle,
	shortenToken,
} from "./dev-account-view.hook";
export default function DevAccountView() {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { keyboardHeight } = useKeyboard();
	const scrollRef = useRef<ScrollViewInstance>(null);
	/** Where the token form starts, so focusing a field can scroll to it. */
	const formOffset = useRef(0);

	// Shrinks the page to the space the keyboard leaves rather than padding the
	// scroll content: the gap between sections stays put, and the form ends up
	// above the keyboard instead of behind it. The bottom inset is already
	// covered by the keyboard, so it is not paid for twice.
	const avoidKeyboardStyle = useAnimatedStyle(() => ({
		paddingBottom: Math.max(keyboardHeight.value - insets.bottom, 0),
	}));

	// Android pans the window on its own, but only far enough for the field —
	// the note input below it stays hidden. Scrolling the whole form up is what
	// keeps both fields and the buttons reachable on either platform.
	const handleFieldFocus = () => {
		setTimeout(
			() =>
				scrollRef.current?.scrollTo({
					y: Math.max(formOffset.current - 12, 0),
					animated: true,
				}),
			250,
		);
	};

	const handleFormLayout = (event: LayoutChangeEvent) => {
		formOffset.current = event.nativeEvent.layout.y;
	};

	const {
		accounts,
		activeToken,
		auth,
		busyToken,
		handleAdd,
		handleCopyToken,
		handleDeselect,
		handlePaste,
		handleRemove,
		handleSaveCurrent,
		handleSelect,
		isAdding,
		isCurrentSaved,
		noteInput,
		setNoteInput,
		setTokenInput,
		tokenInput,
	} = useDevAccountView();

	return (
		// The screen itself carries the keyboard padding — the header sits at the
		// top, so only the scroll area below it gives up the space.
		<Animated.View
			style={[
				styles.container,
				{ backgroundColor: colors.background },
				avoidKeyboardStyle,
			]}
		>
			<View
				surface="transparent"
				style={[styles.header, { paddingTop: insets.top + 8 }]}
			>
				<Button
					onPress={() =>
						router.canGoBack() ? router.back() : router.replace("/")
					}
					variant="ghost"
					size="icon"
					style={styles.headerButton}
					icon={<ChevronLeft size={24} color={colors.primary} />}
				/>
				<Text variant="subheading" style={styles.headerTitle} numberOfLines={1}>
					Account switcher
				</Text>
				<View surface="transparent" style={styles.headerButton} />
			</View>

			<ScrollView
				ref={scrollRef}
				contentContainerStyle={[
					styles.content,
					{ paddingBottom: insets.bottom + 32 },
				]}
				keyboardShouldPersistTaps="handled"
			>
				{/* Why the screen exists: demoing needs both sides of a conversation,
            and signing in and out by hand between them is the slow way. */}
				<View
					surface="transparent"
					style={[styles.intro, { backgroundColor: colors.warning + "1A" }]}
				>
					<FlaskConical size={18} color={colors.warning} />
					<Text variant="muted" style={styles.introText}>
						Development build only. Tokens are kept in plain storage on this
						device, so only ever save accounts you own.
					</Text>
				</View>

				<Section title="Current session" Icon={UserRoundCheck}>
					{auth ? (
						<View
							style={[
								styles.card,
								{ backgroundColor: colors.surface, borderColor: colors.border },
							]}
						>
							<Text variant="label" style={styles.cardTitle} numberOfLines={1}>
								{auth.user.name}
							</Text>
							<Text variant="muted" style={styles.mono} numberOfLines={1}>
								@{auth.user.username} - {shortenToken(auth.session.token)}
							</Text>
							<View surface="transparent" style={styles.cardActions}>
								<Button
									variant="outline"
									size="sm"
									label="Copy token"
									icon={<Copy size={15} color={colors.text} />}
									style={styles.flexButton}
									onPress={() => handleCopyToken(auth.session.token)}
								/>
								<Button
									variant={isCurrentSaved ? "secondary" : "default"}
									size="sm"
									label={isCurrentSaved ? "Saved" : "Save to list"}
									disabled={isCurrentSaved}
									style={styles.flexButton}
									onPress={handleSaveCurrent}
								/>
							</View>
							<Button
								variant="destructive"
								size="sm"
								label="Sign out (keep token)"
								loading={busyToken === auth.session.token}
								onPress={handleDeselect}
							/>
						</View>
					) : (
						<Text variant="muted" style={styles.hint}>
							Signed out. Pick a saved account below, or sign in normally and
							come back to save that session.
						</Text>
					)}
				</Section>

				<View surface="transparent" onLayout={handleFormLayout}>
					<Section title="Add a token" Icon={KeyRound}>
						<Text variant="muted" style={styles.hint}>
							The token is traded for a session before it is saved, so a bad
							paste is caught here rather than at switch time.
						</Text>
						<Input
							label="Session token"
							value={tokenInput}
							onChangeText={setTokenInput}
							onFocus={handleFieldFocus}
							placeholder="Paste a session token"
							autoCapitalize="none"
							autoCorrect={false}
							textarea={2}
						/>
						<Input
							label="Note (optional)"
							value={noteInput}
							onChangeText={setNoteInput}
							onFocus={handleFieldFocus}
							placeholder="e.g. employer demo"
							autoCapitalize="none"
						/>
						<View surface="transparent" style={styles.cardActions}>
							<Button
								variant="outline"
								label="Paste"
								icon={<ClipboardPaste size={16} color={colors.text} />}
								style={styles.flexButton}
								onPress={handlePaste}
							/>
							<Button
								label="Add"
								icon={<Plus size={16} color="#ffffff" />}
								loading={isAdding}
								disabled={!tokenInput.trim()}
								style={styles.flexButton}
								onPress={handleAdd}
							/>
						</View>
					</Section>
				</View>

				<Section
					title={"Saved accounts (" + accounts.length + ")"}
					Icon={Users}
				>
					{accounts.length === 0 && (
						<Text variant="muted" style={styles.hint}>
							Nothing saved yet.
						</Text>
					)}

					{accounts.map((account) => {
						const isActive = account.token === activeToken;
						const isBusy = busyToken === account.token;
						return (
							<TouchableOpacity
								key={account.token}
								activeOpacity={0.7}
								disabled={!!busyToken}
								accessibilityRole="button"
								accessibilityState={{ selected: isActive }}
								onPress={() =>
									isActive ? handleDeselect() : handleSelect(account)
								}
								style={[
									styles.row,
									{
										backgroundColor: colors.surface,
										borderColor: isActive ? colors.primary : colors.border,
									},
								]}
							>
								<View
									surface="transparent"
									style={[
										styles.iconBadge,
										{
											backgroundColor: isActive
												? colors.primarySubtle
												: colors.primaryMuted,
										},
									]}
								>
									{isBusy ? (
										<ActivityIndicator size="small" color={colors.primary} />
									) : (
										<UserRoundCheck
											size={16}
											color={isActive ? colors.primary : colors.textMuted}
										/>
									)}
								</View>

								<View surface="transparent" style={styles.rowBody}>
									<Text variant="label" style={styles.name} numberOfLines={1}>
										{accountTitle(account)}
									</Text>
									<Text variant="muted" style={styles.mono} numberOfLines={1}>
										{account.username ? "@" + account.username + " - " : ""}
										{shortenToken(account.token)}
									</Text>
									<Text
										style={[
											styles.state,
											{ color: isActive ? colors.primary : colors.textMuted },
										]}
									>
										{isActive ? "Selected - tap to sign out" : "Tap to switch"}
									</Text>
								</View>

								<TouchableOpacity
									onPress={() => handleCopyToken(account.token)}
									hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
								>
									<Copy size={16} color={colors.textMuted} />
								</TouchableOpacity>
								<TouchableOpacity
									onPress={() => handleRemove(account)}
									hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
								>
									<Trash2 size={16} color={colors.danger} />
								</TouchableOpacity>
							</TouchableOpacity>
						);
					})}
				</Section>
			</ScrollView>
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 8,
		paddingBottom: 12,
	},
	headerButton: { width: 40, height: 40 },
	headerTitle: { flex: 1, fontSize: 17, textAlign: "center" },
	content: { padding: 16, gap: 24 },
	intro: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 10,
		borderRadius: 12,
		padding: 14,
	},
	introText: { flex: 1, fontSize: 13, lineHeight: 19 },
	hint: { fontSize: 13 },
	card: { gap: 10, borderRadius: 12, borderWidth: 1, padding: 14 },
	cardTitle: { fontSize: 15 },
	cardActions: { flexDirection: "row", gap: 10 },
	flexButton: { flex: 1 },
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderRadius: 12,
		borderWidth: 1,
		padding: 12,
	},
	rowBody: { flex: 1, gap: 2 },
	name: { fontSize: 15 },
	mono: { fontSize: 12 },
	state: { fontSize: 11, fontWeight: "600" },
	iconBadge: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
	},
});
