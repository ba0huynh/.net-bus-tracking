import { FlashList } from "@shopify/flash-list";
import { router, Stack } from "expo-router";
import {
	Ban,
	Calendar,
	CalendarX2,
	Check,
	CheckCheck,
	ChevronLeft,
	ChevronRight,
	CircleCheck,
	CircleX,
	Clock,
	MapPin,
	MapPinOff,
	Pencil,
	Plus,
	SlidersHorizontal,
	X,
} from "lucide-react-native";
import {
	ActivityIndicator,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import CalendarDatePicker from "@/components/calendar-date-picker";
import FormField from "@/components/form-field";
import { ConfirmModal } from "@/components/modals/Confirm";
import RecurrenceActionModal from "@/components/recurrence-action-modal";
import { Button } from "@/components/ui/button";
import DateTimePicker from "@/components/ui/DateTimePicker";
import { Input } from "@/components/ui/input";
import ModalUI from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { DAY_KEYS } from "@/constants/date";
import {
	type ShiftListEmployerType,
	type ShiftStatusType,
	ShiftStatusTypes,
} from "@/features/shift-list-employer/shift-list-employer.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useResponsive from "@/hooks/responsive.hook";
import useTranslate from "@/hooks/translate.hook";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import { formatDate, toDate } from "@/services/date.service";
import ShiftListSkeleton from "./components/shift-list-skeleton";
import useJobShiftListEmployerView from "./job-shift-list-employer-view.hook";

export default function JobShiftListEmployerView() {
	const { t } = useTranslate("view:jobShiftListEmployer.");
	// The reason field's copy is the shift page's own, where the same cancel lives.
	const { t: tEdit } = useTranslate("view:shiftEdit.");
	const {
		showFilter,
		setShowFilter,
		showPlaceFilter,
		setShowPlaceFilter,
		range,
		handleRangeChange,
		statuses,
		toggleStatus,
		pendingOnly,
		setPendingOnly,
		handleClearFilters,
		hasFilters,
		hasGeneralFilters,
		hasPlaceFilters,
		jobId,
		handleRecurrenceAction,
		setShowRecurrenceDeleteModal,
		isLoaded,
		isRefreshing,
		shiftList,
		handleLoadMore,
		isLoadingMore,
		hasMore,
		handleRefresh,
		hasPendingWorker,
		isShiftDue,
		canCancelShift,
		finishingShiftIds,
		handleFinishShift,
		dueCount,
		isFinishingAll,
		isFinishAllConfirmVisible,
		showFinishAllConfirm,
		hideFinishAllConfirm,
		handleFinishAllDue,
		handleDeleteDate,
		showRecurrenceDeleteModal,
		handleDeleteShift,
		deleteConfirm,
		handleConfirmDelete,
		cancelDelete,
		cancelReason,
		setCancelReason,
		jobPlaces,
		placeIds,
		setPlaceIds,
		togglePlace,
	} = useJobShiftListEmployerView();
	const { colors, isDark } = useTheme();
	const insets = useSafeAreaInsets();
	// Desktop web: a centered page with the days laid out in two columns.
	const { isDesktop } = useResponsive();
	const cols = 1;

	const handleBack = () => {
		goBackOrHome(`/employer/jobs/${jobId}/shifts`);
	};
	// A whole day is parked as its group key; one shift is parked as the shift.
	const isDateDelete = typeof deleteConfirm === "string";

	// In the stack header, on the right opposite the back arrow, rather than a
	// band of its own under it.
	const header = (
		<View
			surface="transparent"
			style={[styles.toolbar, isDesktop && { paddingRight: 0 }]}
		>
			{/* Place filter button outside - only shown when job has > 1 place */}
			{jobPlaces.length > 1 && (
				<Button
					onPress={() => setShowPlaceFilter(true)}
					variant="outline"
					size="icon"
					accessibilityLabel={t("filter.place", {
						defaultValue: "Lọc địa điểm",
					})}
					style={[
						styles.filterBtn,
						hasPlaceFilters && { borderColor: colors.primary },
					]}
					icon={
						<MapPin
							size={16}
							color={hasPlaceFilters ? colors.primary : colors.textMuted}
						/>
					}
				>
					{hasPlaceFilters && (
						<View
							style={[styles.filterDot, { backgroundColor: colors.primary }]}
						/>
					)}
				</Button>
			)}

			{/* Date, status, and pending filters */}
			<Button
				onPress={() => setShowFilter(true)}
				variant="outline"
				size="icon"
				accessibilityLabel={t("filter.title")}
				style={[
					styles.filterBtn,
					hasGeneralFilters && { borderColor: colors.primary },
				]}
				icon={
					<SlidersHorizontal
						size={16}
						color={hasGeneralFilters ? colors.primary : colors.textMuted}
					/>
				}
			>
				{hasPendingWorker && !pendingOnly ? (
					<View
						style={[styles.filterDot, { backgroundColor: colors.danger }]}
					/>
				) : (
					hasGeneralFilters && (
						<View
							style={[styles.filterDot, { backgroundColor: colors.primary }]}
						/>
					)
				)}
			</Button>

			{/* Add shift button */}
			<Button
				onPress={() => router.push(`/employer/jobs/${jobId}/add-shifts`)}
				variant="default"
				size="sm"
				style={styles.addBtn}
				icon={<Plus size={18} color={colors.background} />}
				label={t("addShift")}
				textStyle={styles.addBtnLabel}
			/>
		</View>
	);

	return (
		<View
			surface="background"
			style={[styles.root, { paddingBottom: insets.bottom }]}
		>
			<View surface="transparent" style={styles.wideWrap}>
				{/* In the header, so the filter stays usable — and stays put — while
          the list is still loading. */}
				<Stack.Screen
					options={{ headerTitle: "", headerRight: () => header }}
				/>

				{isDesktop && (
					<View surface="transparent" style={styles.desktopHeader}>
						<Pressable
							onPress={handleBack}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", {
								defaultValue: "Quay lại",
							})}
							style={styles.backBtn}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</Pressable>
						<View surface="transparent" style={{ flex: 1 }} />
						{header}
					</View>
				)}

				{!isLoaded ? (
					<ShiftListSkeleton />
				) : (
					<FlashList
						key={cols}
						numColumns={cols}
						showsVerticalScrollIndicator={cols === 1}
						data={Object.entries(shiftList)}
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						ItemSeparatorComponent={Separator}
						keyExtractor={([date]) => date}
						contentContainerStyle={styles.listContent}
						onEndReached={handleLoadMore}
						onEndReachedThreshold={0.4}
						ListFooterComponent={
							isLoadingMore ? (
								<ActivityIndicator
									style={styles.loadingMore}
									color={colors.primary}
								/>
							) : null
						}
						// More than one shift waiting to be finished: all of them at once,
						// instead of a button per row.
						ListHeaderComponent={
							dueCount > 1 ? (
								<Button
									onPress={showFinishAllConfirm}
									loading={isFinishingAll}
									style={[
										styles.finishAllBtn,
										{ backgroundColor: colors.success },
									]}
									icon={<CheckCheck size={16} color={colors.background} />}
									label={t("finishAll", { count: dueCount })}
									textStyle={[
										styles.finishAllLabel,
										{ color: colors.background },
									]}
								/>
							) : null
						}
						// Keeps the pull gesture reachable when the list is short or empty
						alwaysBounceVertical
						ListEmptyComponent={
							<EmptyState
								hasFilters={hasFilters}
								onClearFilters={handleClearFilters}
								onAddShift={() =>
									router.push(`/employer/jobs/${jobId}/add-shifts`)
								}
							/>
						}
						renderItem={({ item: [date, shifts], index }) => (
							<View
								surface="transparent"
								style={[styles.dateGroup, cols > 1 && styles.gridCell]}
							>
								{/* Date header row */}
								<View surface="transparent" style={styles.dateHeader}>
									<View surface="transparent" style={styles.dateRow}>
										<Calendar size={14} color={colors.textMuted} />
										<Text
											style={[styles.dateText, { color: colors.textMuted }]}
										>
											{formatDayHeader(shifts, t)}
										</Text>
									</View>
									{/* Nothing left to call off on this day — no button. */}
									{shifts.some(canCancelShift) &&
										(!hasMore || index < Object.keys(shiftList).length - 1) && (
											<Button
												onPress={() => handleDeleteDate(date)}
												variant="outline"
												size="icon"
												style={[
													styles.deleteDateBtn,
													{ borderColor: colors.danger },
												]}
												icon={<CircleX size={14} color={colors.danger} />}
											/>
										)}
								</View>

								{/* Shift items */}
								{shifts.map((shift) => {
									const isDue = isShiftDue(shift);
									return (
										<View
											key={shift.id}
											surface="transparent"
											style={[
												styles.shiftCard,
												{
													backgroundColor: colors.surface ?? colors.background,
													borderColor: isDue
														? colors.warning
														: (colors.border ?? colors.textMuted),
												},
											]}
										>
											<View surface="transparent" style={styles.shiftRow}>
												{/* Siblings, never nested: a pressable inside a pressable
                        is an invalid <button> inside <button> on web. */}
												<TouchableOpacity
													onPress={() =>
														router.push(
															`/employer/shifts/${shift.id}?jobId=${jobId}`,
														)
													}
													activeOpacity={0.7}
													accessibilityRole="button"
													style={styles.shiftRowMain}
												>
													<Clock size={14} color={colors.primary} />
													<Text
														style={[styles.shiftTime, { color: colors.text }]}
													>
														{formatDate({
															date: shift.startTime,
															template: "time",
														})}
														{" – "}
														{formatDate({
															date: shift.endTime,
															template: "time",
														})}
													</Text>

													<ShiftStatusChip
														status={shift.status}
														isDue={isDue}
													/>
													<ChevronRight size={16} color={colors.textMuted} />
												</TouchableOpacity>

												{/* Straight to editing it — notes, places, approval, urgent —
                        without going through the worker list first. Only while
                        it is still open: a finished or cancelled shift is history. */}
												{shift.status === ShiftStatusTypes.InProgress && (
													<TouchableOpacity
														onPress={() =>
															router.push(
																`/employer/shifts/${shift.id}/edit?from=shift_list&jobId=${jobId}`,
															)
														}
														activeOpacity={0.7}
														accessibilityRole="button"
														accessibilityLabel={t("editShift")}
														hitSlop={4}
														style={[
															styles.deleteShiftBtn,
															{ backgroundColor: `${colors.primary}18` },
														]}
													>
														<Pencil size={14} color={colors.primary} />
													</TouchableOpacity>
												)}

												{/* On a one-shift day the date header's delete already does
                        exactly this, so a second button would just be noise. */}
												{shifts.length > 1 && canCancelShift(shift) && (
													<TouchableOpacity
														onPress={() => handleDeleteShift(shift)}
														activeOpacity={0.7}
														accessibilityRole="button"
														accessibilityLabel={t("deleteShift")}
														style={[
															styles.deleteShiftBtn,
															{ backgroundColor: `${colors.danger}18` },
														]}
													>
														<CircleX size={14} color={colors.danger} />
													</TouchableOpacity>
												)}
											</View>

											{(() => {
												const matchedPlace =
													shift.place ??
													(shift.jobPlaceId
														? jobPlaces.find(
																(p) =>
																	p.id === shift.jobPlaceId ||
																	p.placeId === shift.jobPlaceId,
															)
														: null);
												const isGhostShift = !matchedPlace && !shift.jobPlaceId;
												if (jobPlaces.length <= 1) return null;

												const isMissingPlace =
													isGhostShift ||
													(!matchedPlace?.name && !matchedPlace?.address);
												const placeLabel = isMissingPlace
													? t("noPlace", {
															defaultValue: "Chưa gắn địa điểm",
														})
													: matchedPlace?.name || matchedPlace?.address || "";

												return (
													<View
														surface="transparent"
														style={styles.shiftPlaceRow}
													>
														{isMissingPlace ? (
															<MapPinOff size={12} color={colors.warning} />
														) : (
															<MapPin size={12} color={colors.textMuted} />
														)}
														<Text
															style={[
																styles.shiftPlaceText,
																{
																	color: isMissingPlace
																		? colors.warning
																		: colors.textMuted,
																},
															]}
															numberOfLines={1}
														>
															{placeLabel}
														</Text>
													</View>
												);
											})()}

											{/* Over, but still open. The one thing left to do with it. */}
											{isDue && (
												<Button
													onPress={() => handleFinishShift(shift.id)}
													size="sm"
													loading={finishingShiftIds.includes(shift.id)}
													style={[
														styles.finishBtn,
														{ backgroundColor: colors.success },
													]}
													icon={
														<CheckCheck size={14} color={colors.background} />
													}
													label={t("finishShift")}
													textStyle={[
														styles.finishBtnLabel,
														{ color: colors.background },
													]}
												/>
											)}
										</View>
									);
								})}
							</View>
						)}
					/>
				)}
			</View>

			<ConfirmModal
				visible={isFinishAllConfirmVisible}
				title={t("finishAllConfirmTitle", { count: dueCount })}
				description={t("finishAllConfirmDescription")}
				confirmLabel={t("finishAllConfirm")}
				cancelLabel={t("common:cancel")}
				onConfirm={handleFinishAllDue}
				onCancel={hideFinishAllConfirm}
			/>

			{/* Always mounted, shown by `visible`: unmounting it on close cut the
          fade-out short, so it vanished at once instead of fading. */}
			<ModalUI
				visible={showFilter}
				mode="popup"
				onVisibleChange={setShowFilter}
			>
				<Text variant="subheading" style={styles.filterTitle}>
					{t("filter.title")}
				</Text>

				{/* Hidden while "only shifts with applicants" is on: it clears
              these, so showing them empty would invite setting them again. */}
				{!pendingOnly && (
					<>
						<View surface="transparent" style={styles.filterField}>
							<Text style={[styles.filterLabel, { color: colors.textMuted }]}>
								{t("filter.from")}
							</Text>
							<FilterDateField
								value={range.startTime}
								onChange={(d) => handleRangeChange("startTime", d)}
								// null, not the default: the Past tab needs dates behind today.
								minimumDate={null}
								maximumDate={range.endTime}
								placeholder={t("filter.any")}
							/>
						</View>

						<View surface="transparent" style={styles.filterField}>
							<Text style={[styles.filterLabel, { color: colors.textMuted }]}>
								{t("filter.to")}
							</Text>
							<FilterDateField
								value={range.endTime}
								onChange={(d) => handleRangeChange("endTime", d)}
								// Bounding the pickers by each other keeps the range valid, so the
								// server never has to reject a backwards one.
								minimumDate={range.startTime}
								placeholder={t("filter.any")}
							/>
						</View>
					</>
				)}

				{!pendingOnly && (
					<View surface="transparent" style={styles.filterField}>
						<Text style={[styles.filterLabel, { color: colors.textMuted }]}>
							{t("filter.status")}
						</Text>
						<View surface="transparent" style={styles.chipRow}>
							{STATUS_FILTERS.map(({ value, key, Icon, colorKey }) => {
								const isOn = statuses.includes(value);
								const iconColor = isOn ? colors.background : colors[colorKey];
								return (
									<Button
										key={value}
										onPress={() => toggleStatus(value)}
										variant="outline"
										size="sm"
										icon={<Icon size={14} color={iconColor} />}
										style={[
											styles.chip,
											{ backgroundColor: isDark ? colors.surface : "#ffffff" },
											isOn && {
												backgroundColor: colors.primary,
												borderColor: colors.primary,
											},
										]}
										label={t(`status.${key}`)}
										textStyle={[
											styles.chipLabel,
											{ color: isOn ? colors.background : colors.text },
										]}
									/>
								);
							})}
						</View>
					</View>
				)}

				{/* Was a tab of its own; it is a filter like any other. */}
				{hasPendingWorker && (
					<View surface="transparent" style={styles.filterSwitchRow}>
						<View surface="transparent" style={styles.filterSwitchLabel}>
							<View
								style={[styles.pendingDot, { backgroundColor: colors.danger }]}
							/>
							<Text style={[styles.filterLabel, { color: colors.textMuted }]}>
								{t("filter.pendingOnly")}
							</Text>
						</View>
						<Switch checked={pendingOnly} onCheckedChange={setPendingOnly} />
					</View>
				)}

				<View surface="transparent" style={styles.filterActions}>
					<Button
						onPress={handleClearFilters}
						variant="outline"
						size="sm"
						disabled={!hasFilters}
						style={styles.filterAction}
						label={t("translation:common.clear")}
					/>
					<Button
						onPress={() => setShowFilter(false)}
						variant="default"
						size="sm"
						style={styles.filterAction}
						label={t("translation:common.close")}
					/>
				</View>
			</ModalUI>

			{/* Place Select Modal */}
			{jobPlaces.length > 1 && (
				<ModalUI
					visible={showPlaceFilter}
					mode="popup"
					onVisibleChange={setShowPlaceFilter}
				>
					<View style={styles.placeModalContainer}>
						<View style={styles.placeModalHeader}>
							<View
								surface="transparent"
								style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
							>
								<Text style={[styles.placeModalTitle, { color: colors.text }]}>
									{t("filter.selectPlace", { defaultValue: "Chọn vị trí" })}
								</Text>
								{placeIds.length > 0 && (
									<View
										surface="transparent"
										style={[
											styles.placeCountBadge,
											{ backgroundColor: colors.primarySubtle },
										]}
									>
										<Text
											style={[
												styles.placeCountBadgeText,
												{ color: colors.primary },
											]}
										>
											{placeIds.length}
										</Text>
									</View>
								)}
							</View>
							<TouchableOpacity
								onPress={() => setShowPlaceFilter(false)}
								style={styles.placeCloseBtn}
								hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
							>
								<X size={20} color={colors.text} />
							</TouchableOpacity>
						</View>

						<ScrollView
							contentContainerStyle={{ paddingVertical: 4 }}
							showsVerticalScrollIndicator={false}
							style={{ maxHeight: 420 }}
						>
							{/* Option: Tất cả địa điểm */}
							<TouchableOpacity
								onPress={() => setPlaceIds([])}
								style={[
									styles.placeListItem,
									{
										borderBottomColor: colors.border,
										backgroundColor:
											placeIds.length === 0
												? isDark
													? colors.surface
													: "#f0fdf4"
												: "transparent",
									},
								]}
								activeOpacity={0.7}
							>
								<MapPin
									size={18}
									color={
										placeIds.length === 0
											? isDark
												? colors.primary
												: "#16a34a"
											: colors.textMuted
									}
									style={styles.placeListItemIcon}
								/>
								<View surface="transparent" style={styles.placeListItemText}>
									<Text
										style={[
											styles.placeListItemName,
											{
												color:
													placeIds.length === 0 ? colors.primary : colors.text,
											},
										]}
									>
										{t("filter.allPlaces", {
											defaultValue: "Tất cả địa điểm",
										})}
									</Text>
									<Text variant="muted" style={styles.placeListItemAddress}>
										{t("place.allPlacesFilterDesc", {
											defaultValue: "Hiển thị ca làm ở tất cả các địa điểm",
										})}
									</Text>
								</View>
								<View
									surface="transparent"
									style={[
										styles.placeCheckbox,
										placeIds.length === 0
											? {
													backgroundColor: colors.primary,
													borderColor: colors.primary,
												}
											: { borderColor: colors.border },
									]}
								>
									{placeIds.length === 0 && <Check size={14} color="#fff" />}
								</View>
							</TouchableOpacity>

							{/* Individual job places */}
							{jobPlaces.map((p) => {
								const isSelected = placeIds.includes(p.id);
								return (
									<TouchableOpacity
										key={p.id}
										onPress={() => togglePlace(p.id)}
										style={[
											styles.placeListItem,
											{
												borderBottomColor: colors.border,
												backgroundColor: isSelected
													? isDark
														? colors.surface
														: "#f0fdf4"
													: "transparent",
											},
										]}
										activeOpacity={0.7}
									>
										<MapPin
											size={18}
											color={
												isSelected
													? isDark
														? colors.primary
														: "#16a34a"
													: colors.textMuted
											}
											style={styles.placeListItemIcon}
										/>
										<View
											surface="transparent"
											style={styles.placeListItemText}
										>
											<Text
												style={[
													styles.placeListItemName,
													{
														color: isSelected ? colors.primary : colors.text,
													},
												]}
											>
												{p.name || p.address || ""}
											</Text>
											{p.address && p.name && (
												<Text
													variant="muted"
													style={styles.placeListItemAddress}
												>
													{p.address}
												</Text>
											)}
										</View>
										<View
											surface="transparent"
											style={[
												styles.placeCheckbox,
												isSelected
													? {
															backgroundColor: colors.primary,
															borderColor: colors.primary,
														}
													: { borderColor: colors.border },
											]}
										>
											{isSelected && <Check size={14} color="#fff" />}
										</View>
									</TouchableOpacity>
								);
							})}

							{/* Unassigned shifts option */}
							{(() => {
								const isSelected = placeIds.includes("unassigned");
								return (
									<TouchableOpacity
										onPress={() => togglePlace("unassigned")}
										style={[
											styles.placeListItem,
											{
												borderBottomColor: colors.border,
												backgroundColor: isSelected
													? isDark
														? colors.surface
														: "#fffbeb"
													: "transparent",
											},
										]}
										activeOpacity={0.7}
									>
										<MapPin
											size={18}
											color={isSelected ? colors.warning : colors.textMuted}
											style={styles.placeListItemIcon}
										/>
										<View
											surface="transparent"
											style={styles.placeListItemText}
										>
											<Text
												style={[
													styles.placeListItemName,
													{
														color: isSelected ? colors.warning : colors.text,
													},
												]}
											>
												{t("noPlace", {
													defaultValue: "Chưa gắn địa điểm",
												})}
											</Text>
											<Text variant="muted" style={styles.placeListItemAddress}>
												{t("noPlaceDesc", {
													defaultValue: "Ca làm chưa chọn địa điểm cụ thể",
												})}
											</Text>
										</View>
										<View
											surface="transparent"
											style={[
												styles.placeCheckbox,
												isSelected
													? {
															backgroundColor: colors.warning,
															borderColor: colors.warning,
														}
													: { borderColor: colors.border },
											]}
										>
											{isSelected && <Check size={14} color="#fff" />}
										</View>
									</TouchableOpacity>
								);
							})()}
						</ScrollView>

						<View surface="transparent" style={styles.placeModalFooter}>
							<Button
								variant="default"
								style={{ width: "100%" }}
								onPress={() => setShowPlaceFilter(false)}
							>
								<Text style={{ color: "#fff", fontWeight: "700" }}>
									{placeIds.length > 0
										? `Xong (${placeIds.length} đã chọn)`
										: "Xong"}
								</Text>
							</Button>
						</View>
					</View>
				</ModalUI>
			)}

			{!!showRecurrenceDeleteModal && (
				<RecurrenceActionModal
					onClose={() => setShowRecurrenceDeleteModal(null)}
					onAction={(a) => handleRecurrenceAction(a)}
				/>
			)}

			{/* Deleting cannot be undone, and a one-off shift has no recurrence sheet
          to answer first, so it asks here instead */}
			{!!deleteConfirm && (
				<ConfirmModal
					visible
					variant="destructive"
					title={t(isDateDelete ? "deleteDateTitle" : "deleteShiftTitle")}
					description={t(
						isDateDelete ? "deleteDateDescription" : "deleteShiftDescription",
					)}
					confirmLabel={t("deleteShift")}
					// Not 'Huỷ': next to 'Huỷ ca' it reads as the same button.
					cancelLabel={t("keepShift")}
					onConfirm={handleConfirmDelete}
					onCancel={cancelDelete}
				>
					{/* What the workers holding a place are told, as the employer
              writes it — the same as cancelling from the shift's own page. */}
					<View surface="transparent">
						<FormField label={tEdit("cancelReason")}>
							<Input
								value={cancelReason}
								onChangeText={setCancelReason}
								placeholder={tEdit("cancelReasonPlaceholder")}
								textarea={3}
								maxLength={500}
							/>
						</FormField>
					</View>
				</ConfirmModal>
			)}
		</View>
	);
}

/** The three statuses with icons and semantic colors. */
const STATUS_FILTERS: {
	value: ShiftStatusType;
	key: string;
	Icon: typeof Clock;
	colorKey: "primary" | "success" | "danger";
}[] = [
	{
		value: ShiftStatusTypes.InProgress,
		key: "in_progress",
		Icon: Clock,
		colorKey: "primary",
	},
	{
		value: ShiftStatusTypes.Finished,
		key: "finished",
		Icon: CircleCheck,
		colorKey: "success",
	},
	{
		value: ShiftStatusTypes.Cancelled,
		key: "cancelled",
		Icon: CircleX,
		colorKey: "danger",
	},
];

/**
 * Where one shift stands. A shift that is over but still open says so in the
 * warning colour — that is the one state the employer has to act on.
 */
function ShiftStatusChip({
	status,
	isDue,
}: {
	status: string;
	isDue: boolean;
}) {
	const { t } = useTranslate("view:jobShiftListEmployer.");
	const { colors } = useTheme();
	const { color, label, Icon } = isDue
		? { color: colors.warning, label: t("status.due"), Icon: Clock }
		: status === ShiftStatusTypes.Finished
			? {
					color: colors.success,
					label: t("status.finished"),
					Icon: CircleCheck,
				}
			: status === ShiftStatusTypes.Cancelled
				? { color: colors.danger, label: t("status.cancelled"), Icon: Ban }
				: { color: colors.textMuted, label: "", Icon: Clock };
	// The completion action already communicates a due shift, so do not repeat
	// that state with a "Chờ hoàn thành" chip.
	if (isDue || !label) return null;
	return (
		<View
			surface="transparent"
			style={[styles.statusChip, { backgroundColor: `${color}18` }]}
		>
			<Icon size={11} color={color} />
			<Text style={[styles.statusChipText, { color }]}>{label}</Text>
		</View>
	);
}

function Separator() {
	return <View surface="transparent" style={{ height: 8 }} />;
}

/**
 * Nothing to show, and why. A filtered-out list is a different problem from a
 * job with no shifts, so each gets its own way out: clear the range, or post
 * the first shift.
 */
function EmptyState({
	hasFilters,
	onClearFilters,
	onAddShift,
}: {
	hasFilters: boolean;
	onClearFilters: () => void;
	onAddShift: () => void;
}) {
	const { t } = useTranslate("view:jobShiftListEmployer.");
	const { colors } = useTheme();

	const key = hasFilters ? "filtered" : "none";

	return (
		<View surface="transparent" style={styles.empty}>
			<View
				surface="transparent"
				style={[styles.emptyIcon, { backgroundColor: `${colors.primary}18` }]}
			>
				<CalendarX2 size={28} color={colors.primary} />
			</View>
			<Text variant="subheading" style={styles.emptyTitle}>
				{t(`empty.${key}.title`)}
			</Text>
			<Text variant="muted" style={styles.emptyText}>
				{t(`empty.${key}.description`)}
			</Text>

			{hasFilters ? (
				<Button
					onPress={onClearFilters}
					variant="outline"
					size="sm"
					style={styles.emptyBtn}
					label={t("translation:common.clear")}
				/>
			) : (
				<Button
					onPress={onAddShift}
					size="sm"
					style={styles.emptyBtn}
					icon={<Plus size={16} color={colors.background} />}
					label={t("addShift")}
				/>
			)}
		</View>
	);
}

/**
 * One bound of the range. iOS gets the month grid — picking "the Fridays in
 * March" off a wheel is guesswork — while Android keeps its native dialog,
 * which is already a calendar.
 *
 * The web build gets the grid too: the native picker behind `DateTimePicker`
 * does not exist there, so tapping the field did nothing at all.
 */
function FilterDateField({
	value,
	onChange,
	minimumDate,
	maximumDate,
	placeholder,
}: {
	value: Date | null;
	onChange: (date: Date) => void;
	minimumDate?: Date | null;
	maximumDate?: Date | null;
	placeholder?: string;
}) {
	const { isIOS, isWeb } = usePlatform();
	if (isIOS || isWeb) {
		return (
			<CalendarDatePicker
				value={value}
				onChange={onChange}
				minimumDate={minimumDate}
				maximumDate={maximumDate}
				placeholder={placeholder}
			/>
		);
	}
	return (
		<DateTimePicker
			mode="date"
			value={value}
			onChange={onChange}
			minimumDate={minimumDate}
			maximumDate={maximumDate}
			placeholder={placeholder}
		/>
	);
}

/**
 * "Monday, day 5/9" — the same day header the worker-side shift list uses
 * (see views/job-detail-worker/components/shift-list.tsx). The year shows only
 * when the day falls outside the current one.
 *
 * Read off the first shift rather than parsed out of the group key: the key is
 * whatever the server formatted it as, and a shift always carries a real date.
 */
function formatDayHeader(
	shifts: ShiftListEmployerType,
	t: ReturnType<typeof useTranslate>["t"],
) {
	const first = shifts[0];
	if (!first) return "";
	const date = toDate(first.startTime);
	const weekday = t(
		`translation:calendar.days.long.${DAY_KEYS[date.getDay()]}`,
	);
	const dayLabel = t("translation:screens.jobDetail.dayLabel");
	const year =
		date.getFullYear() !== new Date().getFullYear()
			? `/${date.getFullYear()}`
			: "";
	return `${weekday}, ${dayLabel} ${date.getDate()}/${date.getMonth() + 1}${year}`;
}

const styles = StyleSheet.create({
	root: { flex: 1 },

	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingTop: 16,
		paddingBottom: 8,
	},
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},

	/* ── Tab bar ── */
	// paddingTop is applied inline: useDefaultScreenOptions only shows the stack
	// header on iOS, so Android has to clear the status bar itself.
	toolbar: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		// The web header puts it flush against the window edge otherwise.
		paddingRight: Platform.OS === "web" ? 12 : 0,
	},
	tabs: {
		flexDirection: "row",
		borderRadius: 10,
		padding: 4,
		gap: 4,
		alignSelf: "flex-start",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.05,
			blur: 3,
			elevation: 1,
		}),
	},
	tab: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 14,
		paddingVertical: 8,
		borderRadius: 8,
	},
	tabLabel: { fontSize: 14, fontWeight: "500" },
	pendingBtn: {
		position: "relative",
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 10,
		paddingVertical: 8,
		borderRadius: 8,
	},
	redDot: {
		position: "absolute",
		top: 6,
		right: 6,
		width: 8,
		height: 8,
		borderRadius: 4,
		backgroundColor: "#EF4444",
	},
	addBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 14,
		paddingVertical: 9,
		borderRadius: 8,
		...shadow({ offsetY: 2, opacity: 0.2, blur: 4, elevation: 3 }),
	},
	addBtnLabel: { fontSize: 14, fontWeight: "600" },

	/* ── Date range filter ── */
	filterBtn: {
		marginLeft: "auto", // pairs with the Add button on the right
		position: "relative",
		width: 36,
		height: 36,
		borderRadius: 8,
	},
	filterDot: {
		position: "absolute",
		top: 5,
		right: 5,
		width: 7,
		height: 7,
		borderRadius: 4,
	},
	filterTitle: { fontSize: 17, marginBottom: 4 },
	filterField: { gap: 6, marginTop: 12 },
	filterLabel: { fontSize: 11, fontWeight: "600", letterSpacing: 0.3 },
	filterActions: { flexDirection: "row", gap: 8, marginTop: 20 },
	filterAction: { flex: 1 },

	/* ── List ── */
	// paddingTop: the first day heading sat right against the header line.
	listContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 },
	loadingMore: { marginVertical: 20 },
	wideWrap: { flex: 1, width: "100%", maxWidth: 720, alignSelf: "center" },
	gridCell: { flex: 1, paddingHorizontal: 8 },

	/* ── Empty state ── */
	empty: { alignItems: "center", gap: 8, paddingVertical: 48 },
	emptyIcon: {
		width: 64,
		height: 64,
		borderRadius: 32,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 8,
	},
	emptyTitle: { fontSize: 17 },
	emptyText: { fontSize: 14, textAlign: "center" },
	emptyBtn: { marginTop: 8, paddingHorizontal: 20 },

	/* ── Date group ── */
	dateGroup: { gap: 8 },
	dateHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 4,
	},
	dateRow: { flexDirection: "row", alignItems: "center", gap: 6 },
	dateText: { fontSize: 13, fontWeight: "600", letterSpacing: 0.3 },
	deleteDateBtn: {
		width: 32,
		height: 32,
		borderRadius: 6,
		borderWidth: 1,
	},

	/* ── Shift card ── */
	shiftRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 12,
		paddingHorizontal: 14,
	},
	shiftRowMain: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	statusChip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingHorizontal: 7,
		paddingVertical: 3,
		borderRadius: 999,
	},
	statusChipText: { fontSize: 11, fontWeight: "700" },
	finishBtn: {
		marginHorizontal: 14,
		marginBottom: 12,
		height: 34,
		borderRadius: 8,
		gap: 6,
	},
	finishBtnLabel: { fontSize: 12, fontWeight: "700" },
	finishAllBtn: { borderRadius: 12, marginBottom: 16, gap: 6 },
	finishAllLabel: { fontSize: 14, fontWeight: "700" },
	chipRow: { flexDirection: "row", gap: 6 },
	chip: {
		flex: 1,
		borderRadius: 999,
		backgroundColor: "#ffffff",
		paddingHorizontal: 8,
		gap: 6,
	},
	chipLabel: { fontSize: 12, fontWeight: "600" },
	filterSwitchLabel: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	pendingDot: { width: 7, height: 7, borderRadius: 4 },
	filterSwitchRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
		paddingVertical: 4,
	},
	shiftCard: {
		borderRadius: 10,
		borderWidth: 1,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.04,
			blur: 3,
			elevation: 1,
		}),
	},
	// flex:1 lets the time sit left and pushes the trailing controls to the edge.
	shiftTime: { flex: 1, fontSize: 14, fontWeight: "500" },
	shiftPlaceRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 14,
		marginTop: -4,
		marginBottom: 8,
	},
	shiftPlaceText: { flex: 1, fontSize: 12 },
	deleteShiftBtn: {
		width: 30,
		height: 30,
		borderRadius: 6,
		alignItems: "center",
		justifyContent: "center",
	},
	placeModalContainer: {
		padding: 4,
		maxHeight: 520,
	},
	placeModalHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 12,
		paddingBottom: 12,
		borderBottomWidth: 1,
		borderBottomColor: "rgba(0,0,0,0.05)",
	},
	placeModalTitle: {
		fontSize: 18,
		fontWeight: "700",
	},
	placeCountBadge: {
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 999,
	},
	placeCountBadgeText: {
		fontSize: 12,
		fontWeight: "700",
	},
	placeCloseBtn: {
		padding: 4,
	},
	placeListItem: {
		flexDirection: "row",
		alignItems: "center",
		paddingVertical: 12,
		paddingHorizontal: 8,
		borderBottomWidth: 1,
		borderRadius: 8,
		gap: 12,
	},
	placeListItemIcon: {
		marginTop: 2,
	},
	placeListItemText: {
		flex: 1,
		gap: 2,
	},
	placeListItemName: {
		fontSize: 14,
		fontWeight: "600",
	},
	placeListItemAddress: {
		fontSize: 12,
	},
	placeCheckbox: {
		width: 22,
		height: 22,
		borderRadius: 6,
		borderWidth: 1.5,
		alignItems: "center",
		justifyContent: "center",
	},
	placeModalFooter: {
		marginTop: 12,
		paddingTop: 8,
		borderTopWidth: StyleSheet.hairlineWidth,
		borderTopColor: "rgba(0,0,0,0.08)",
	},
});
