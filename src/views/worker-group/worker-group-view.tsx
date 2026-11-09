import { FlashList } from "@shopify/flash-list";
import { router, Stack } from "expo-router";
import { ChevronLeft, Plus, UsersRound } from "lucide-react-native";
import {
	Platform,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	useWindowDimensions,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MascotLoading from "@/components/mascot/mascot-loading";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import useTranslate from "@/hooks/translate.hook";
import GroupCard from "./components/group-card";
import useWorkerGroupView from "./worker-group-view.hook";
export default function WorkerGroupView() {
	const {
		token,
		groups,
		isLoading,
		isRefreshing,
		handleRefresh,
		handleDelete,
		confirmElement,
		openCreate,
		openEdit,
	} = useWorkerGroupView();
	const { t } = useTranslate("screens.groups.");
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();

	if (!token) return <LoadingScreen />;

	return (
		<View surface="background" style={styles.root}>
			{/* The add button in the stack header, opposite the back arrow, rather
          than a band of the page under it. */}
			<Stack.Screen
				options={{
					headerTitle: "",
					headerRight: () => (
						<Button
							onPress={openCreate}
							size="sm"
							style={styles.newBtn}
							icon={<Plus size={16} color={colors.background} />}
							label={t("newGroup")}
							textStyle={styles.newBtnLabel}
						/>
					),
				}}
			/>

			{isDesktop && (
				<View surface="transparent" style={styles.desktopHeader}>
					<View surface="transparent" style={styles.desktopHeaderLeft}>
						<Pressable
							onPress={() =>
								goBackOrHome("/employer/groups")
							}
							accessibilityRole="button"
							accessibilityLabel={t("translation:common.back", {
								defaultValue: "Quay lại",
							})}
							style={styles.backBtn}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</Pressable>
						<Text style={[styles.desktopHeaderTitle, { color: colors.text }]}>
							{t("title", { defaultValue: "Nhóm quản lý" })}
						</Text>
					</View>

					<Button
						onPress={openCreate}
						size="sm"
						style={styles.newBtn}
						icon={<Plus size={16} color={colors.background} />}
						label={t("newGroup")}
						textStyle={styles.newBtnLabel}
					/>
				</View>
			)}

			{isLoading ? (
				<View surface="transparent" style={styles.centered}>
					<MascotLoading />
				</View>
			) : groups.length === 0 ? (
				// A ScrollView, not a plain View: an empty list has nothing to pull
				// against, so the refresh gesture would never fire and a group created
				// on another device could not be pulled in. flexGrow lets the content
				// fill the viewport so `centered` still centres it, and
				// alwaysBounceVertical keeps iOS pullable at exactly one screenful.
				<ScrollView
					contentContainerStyle={[
						styles.emptyScroll,
						styles.empty,
						isDesktop && styles.desktopWrap,
					]}
					alwaysBounceVertical
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={handleRefresh}
							tintColor={colors.primary}
							colors={[colors.primary]}
						/>
					}
				>
					<View
						surface="transparent"
						style={[
							styles.emptyIcon,
							{ backgroundColor: colors.primary + "18" },
						]}
					>
						<UsersRound size={32} color={colors.primary} />
					</View>
					<Text variant="subheading" style={styles.emptyTitle}>
						{t("emptyTitle")}
					</Text>
					<Text variant="muted" style={styles.emptyDescription}>
						{t("emptyDescription")}
					</Text>
					<Button
						onPress={openCreate}
						style={styles.emptyBtn}
						label={t("createFirst")}
					/>
				</ScrollView>
			) : (
				<FlashList
					data={groups}
					keyExtractor={(group) => group.id}
					contentContainerStyle={{
						...styles.listContent,
						paddingBottom: 16 + insets.bottom,
						maxWidth: isDesktop ? 760 : undefined,
						width: "100%",
						alignSelf: "center",
					}}
					ItemSeparatorComponent={Separator}
					onRefresh={handleRefresh}
					refreshing={isRefreshing}
					renderItem={({ item }) => (
						<GroupCard
							group={item}
							onEdit={() => openEdit(item)}
							onDelete={() => handleDelete(item)}
						/>
					)}
				/>
			)}
			{confirmElement}
		</View>
	);
}

function Separator() {
	return <View surface="transparent" style={{ height: 10 }} />;
}

const styles = StyleSheet.create({
	root: { flex: 1 },
	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		maxWidth: 760,
		width: "100%",
		alignSelf: "center",
		paddingHorizontal: 16,
		paddingTop: 16,
		paddingBottom: 8,
	},
	desktopHeaderLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	desktopHeaderTitle: {
		fontSize: 20,
		fontWeight: "700",
	},
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	desktopWrap: {
		maxWidth: 760,
		width: "100%",
		alignSelf: "center",
	},

	// The web header puts it flush against the window edge otherwise.
	newBtn: {
		paddingHorizontal: 14,
		borderRadius: 8,
		marginRight: Platform.OS === "web" ? 12 : 0,
	},
	newBtnLabel: { fontSize: 14, fontWeight: "600" },

	centered: { flex: 1, alignItems: "center", justifyContent: "center" },
	// flexGrow, not flex: the scroll content has to be allowed to fill the
	// viewport before `empty` can centre anything inside it.
	emptyScroll: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
	empty: { paddingHorizontal: 32, gap: 8 },
	emptyIcon: {
		width: 72,
		height: 72,
		borderRadius: 36,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 8,
	},
	emptyTitle: { fontSize: 18 },
	emptyDescription: { fontSize: 14, textAlign: "center" },
	emptyBtn: { marginTop: 8, paddingHorizontal: 20 },

	listContent: { padding: 16 },
});
