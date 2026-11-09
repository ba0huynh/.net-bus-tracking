import { FlashList } from "@shopify/flash-list";
import { router, Stack } from "expo-router";
import { ChevronLeft, MapPin, Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import {
	Platform,
	Pressable,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BottomStickyContainer from "@/components/bottom-sticky-container";
import MascotLoading from "@/components/mascot/mascot-loading";
import { ConfirmModal } from "@/components/modals/Confirm";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkBox";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import useTranslate from "@/hooks/translate.hook";
import PlaceListCard from "./place-list-card";
import usePlaceListView from "./place-list-view.hook";

export default function PlaceListView() {
	const {
		places,
		isLoading,
		deleteTarget,
		isDeleting,
		requestDelete,
		cancelDelete,
		handleDelete,
		handleEdit,
		handleCreate,

		isSelectMode,
		selectedIds,
		isAllSelected,
		isDeletingMany,
		showBulkDeleteConfirm,
		setShowBulkDeleteConfirm,
		toggleSelectMode,
		enableSelectMode,
		toggleSelect,
		toggleSelectAll,
		handleBulkDelete,
	} = usePlaceListView();
	const { t } = useTranslate("screens.places.");
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const [bottomBarHeight, setBottomBarHeight] = useState(0);

	return (
		<View surface="background" style={styles.root}>
			{/* The header action buttons: select/cancel and add button */}
			<Stack.Screen
				options={{
					headerTitle: "",
					headerRight: () => (
						<View surface="transparent" style={styles.headerRightRow}>
							{places.length > 0 && (
								<Button
									onPress={toggleSelectMode}
									size="sm"
									variant={isSelectMode ? "secondary" : "outline"}
									style={styles.selectBtn}
									label={isSelectMode ? t("cancelSelect") : t("select")}
									textStyle={styles.selectBtnLabel}
								/>
							)}
							{!isSelectMode && (
								<Button
									onPress={handleCreate}
									size="sm"
									style={styles.newBtn}
									icon={<Plus size={16} color={colors.background} />}
									label={t("addPlace")}
									textStyle={styles.newBtnLabel}
								/>
							)}
						</View>
					),
				}}
			/>

			{isDesktop && (
				<View surface="transparent" style={styles.desktopHeader}>
					<View surface="transparent" style={styles.desktopHeaderLeft}>
						<Pressable
							onPress={() =>
								goBackOrHome("/employer/places")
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
							{t("title", { defaultValue: "Địa điểm làm việc" })}
						</Text>
					</View>

					<View surface="transparent" style={styles.headerRightRow}>
						{places.length > 0 && (
							<Button
								onPress={toggleSelectMode}
								size="sm"
								variant={isSelectMode ? "secondary" : "outline"}
								style={styles.selectBtn}
								label={isSelectMode ? t("cancelSelect") : t("select")}
								textStyle={styles.selectBtnLabel}
							/>
						)}
						{!isSelectMode && (
							<Button
								onPress={handleCreate}
								size="sm"
								style={styles.newBtn}
								icon={<Plus size={16} color={colors.background} />}
								label={t("addPlace")}
								textStyle={styles.newBtnLabel}
							/>
						)}
					</View>
				</View>
			)}

			{isLoading ? (
				<View surface="transparent" style={styles.centered}>
					<MascotLoading />
				</View>
			) : places.length === 0 ? (
				<View surface="transparent" style={[styles.centered, styles.empty]}>
					<View
						surface="transparent"
						style={[
							styles.emptyIcon,
							{ backgroundColor: `${colors.primary}18` },
						]}
					>
						<MapPin size={32} color={colors.primary} />
					</View>
					<Text variant="subheading" style={styles.emptyTitle}>
						{t("noPlaces")}
					</Text>
					<Button
						onPress={handleCreate}
						style={styles.emptyBtn}
						label={t("addFirst")}
					/>
				</View>
			) : (
				<FlashList
					data={places}
					keyExtractor={(place) => place.id}
					extraData={[isSelectMode, selectedIds]}
					contentContainerStyle={{
						...styles.listContent,
						paddingBottom:
							(isSelectMode ? bottomBarHeight + 8 : 16) + insets.bottom,
						maxWidth: isDesktop ? 760 : undefined,
						width: "100%",
						alignSelf: "center",
					}}
					ItemSeparatorComponent={Separator}
					renderItem={({ item }) => (
						<PlaceListCard
							item={item}
							isSelectMode={isSelectMode}
							isSelected={selectedIds.has(item.id)}
							onToggleSelect={() => toggleSelect(item.id)}
							onLongPress={() => enableSelectMode(item.id)}
							onDelete={() => requestDelete(item)}
							onEdit={() => handleEdit(item.id)}
						/>
					)}
				/>
			)}

			<BottomStickyContainer
				visible={isSelectMode}
				handlePadding={false}
				onHeightChange={setBottomBarHeight}
			>
				<View
					surface="transparent"
					style={[styles.bulkBar, isDesktop && styles.desktopWrap]}
				>
					<TouchableOpacity
						onPress={toggleSelectAll}
						style={styles.selectAllBtn}
						activeOpacity={0.7}
					>
						<Checkbox
							checked={isAllSelected}
							onCheckedChange={toggleSelectAll}
						/>
						<Text style={styles.selectAllText}>
							{isAllSelected ? t("deselectAll") : t("selectAll")}
						</Text>
						<Text variant="muted" style={styles.selectedCount}>
							({selectedIds.size})
						</Text>
					</TouchableOpacity>

					<Button
						variant="destructive"
						size="sm"
						disabled={selectedIds.size === 0}
						loading={isDeletingMany}
						icon={<Trash2 size={16} color="#ffffff" />}
						label={`${t("translation:common.delete")}${
							selectedIds.size > 0 ? ` (${selectedIds.size})` : ""
						}`}
						onPress={() => setShowBulkDeleteConfirm(true)}
						style={styles.deleteBulkBtn}
					/>
				</View>
			</BottomStickyContainer>

			{deleteTarget && (
				<ConfirmModal
					visible
					variant="destructive"
					title={t("deleteTitle")}
					description={t("deleteDescription")}
					confirmLabel={
						isDeleting
							? t("translation:common.deleting")
							: t("translation:common.delete")
					}
					cancelLabel={t("translation:common.cancel")}
					onCancel={cancelDelete}
					onConfirm={handleDelete}
				/>
			)}

			{showBulkDeleteConfirm && (
				<ConfirmModal
					visible
					variant="destructive"
					title={t("deleteSelectedTitle", { count: selectedIds.size })}
					description={t("deleteSelectedDescription", {
						count: selectedIds.size,
					})}
					confirmLabel={
						isDeletingMany
							? t("translation:common.deleting")
							: t("translation:common.delete")
					}
					cancelLabel={t("translation:common.cancel")}
					onCancel={() => setShowBulkDeleteConfirm(false)}
					onConfirm={handleBulkDelete}
				/>
			)}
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

	headerRightRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginRight: Platform.OS === "web" ? 12 : 0,
	},
	selectBtn: {
		paddingHorizontal: 12,
		borderRadius: 8,
	},
	selectBtnLabel: { fontSize: 14, fontWeight: "600" },
	newBtn: {
		paddingHorizontal: 14,
		borderRadius: 8,
	},
	newBtnLabel: { fontSize: 14, fontWeight: "600" },

	centered: { flex: 1, alignItems: "center", justifyContent: "center" },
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
	emptyBtn: { marginTop: 8, paddingHorizontal: 20 },

	listContent: { padding: 16 },

	bulkBar: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		width: "100%",
	},
	selectAllBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 4,
	},
	selectAllText: {
		fontSize: 14,
		fontWeight: "600",
	},
	selectedCount: {
		fontSize: 14,
	},
	deleteBulkBtn: {
		paddingHorizontal: 14,
		borderRadius: 8,
	},
});
