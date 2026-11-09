import { router } from "expo-router";
import {
	CalendarDays,
	Check,
	Clock,
	Compass,
	Copy,
	DollarSign,
	Hourglass,
	Info,
	MapPin,
	Plus,
	StickyNote,
	Trash2,
	Users,
	X,
	Zap,
} from "lucide-react-native";
import { useRef, useState } from "react";
import {
	Dimensions,
	Keyboard,
	ScrollView,
	type ScrollViewInstance,
	StyleSheet,
	type TextInputInstance,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BottomStickyContainer from "@/components/bottom-sticky-container";
import CalendarDatePicker from "@/components/calendar-date-picker";
import FormField from "@/components/form-field";
import { ConfirmModal } from "@/components/modals/Confirm";
import RecurrenceSelectSection from "@/components/recurrence-select-section";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import DateTimePicker from "@/components/ui/DateTimePicker";
import { Input } from "@/components/ui/input";
import ModalUI from "@/components/ui/modal";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useShiftCreateView from "./shift-create-view.hook";
import type { ShiftForm } from "./shift-create-view.type";

export default function ShiftCreateView() {
	const {
		handleChangeShifts,
		form,
		handleChange,
		handleSubmit,
		addShift,
		duplicateShift,
		removeShift,
		isSubmiting,
		showSuccess,
		handleSuccess,
		errors,
		canShiftBeUrgent,
		jobPlaces,
	} = useShiftCreateView();
	const { t } = useTranslate("view:shiftCreate.");
	const { colors, isDark } = useTheme();
	const [footerHeight, setFooterHeight] = useState(0);
	const [selectingPlaceTarget, setSelectingPlaceTarget] = useState<
		"day" | number | null
	>(null);
	const insets = useSafeAreaInsets();
	const { isIOS } = usePlatform();
	const scrollRef = useRef<ScrollViewInstance>(null);
	const scrollY = useRef(0);
	const notesInputs = useRef<Record<number, TextInputInstance | null>>({});

	const dayPlaceIds =
		form.jobPlaceIds && form.jobPlaceIds.length > 0
			? form.jobPlaceIds
			: form.jobPlaceId
				? [form.jobPlaceId]
				: [];

	const formatPlaceSummary = (placeIds: string[]) => {
		const fallback = t("place.allPlaces", {
			defaultValue: "Tất cả địa điểm",
		});
		if (placeIds.length === 0) return fallback;
		const matched = jobPlaces.filter((p) => placeIds.includes(p.id));
		if (matched.length === 1) {
			return matched[0].name || matched[0].address || fallback;
		}
		if (matched.length > 1) {
			return `${matched[0].name || matched[0].address} (+${matched.length - 1})`;
		}
		return fallback;
	};

	/**
	 * Scrolls so the whole of a shift's notes box sits above the keyboard, not
	 * just the line being typed on, which is all the system's own adjustment
	 * does. iOS only: Android pans the window, and measuring through that is moot.
	 */
	const revealNotes = (index: number) => {
		if (!isIOS) return;
		// Once the keyboard has finished coming up, so its height is known.
		setTimeout(() => {
			const keyboardHeight = Keyboard.metrics()?.height ?? 0;
			notesInputs.current[index]?.measureInWindow((_x, y, _w, height) => {
				const hidden =
					y + height + 16 - (Dimensions.get("window").height - keyboardHeight);
				if (hidden > 0)
					scrollRef.current?.scrollTo({
						y: scrollY.current + hidden,
						animated: true,
					});
			});
		}, 350);
	};

	return (
		<View style={styles.container}>
			<ScrollView
				ref={scrollRef}
				scrollEventThrottle={16}
				onScroll={(e) => {
					scrollY.current = e.nativeEvent.contentOffset.y;
				}}
				contentContainerStyle={[
					styles.scrollContent,
					{
						// The footer never hides here, so the content always clears it.
						paddingBottom: footerHeight + insets.bottom,
						paddingTop: 16 + (isIOS ? 0 : insets.top),
					},
				]}
				// The field being typed in scrolls up above the keyboard (iOS; Android
				// pans the window), and a tap on a button still lands with it open.
				automaticallyAdjustKeyboardInsets
				keyboardShouldPersistTaps="handled"
				keyboardDismissMode="interactive"
			>
				<Section title={t("date.section")} Icon={CalendarDays}>
					<View
						surface="background"
						style={[styles.dateCard, { borderColor: colors.border }]}
					>
						<FormField label={t("date.label")}>
							{/* Android's own date dialog is already a month grid; iOS would
                  otherwise get a spinner, which hides the weekday. */}
							{isIOS ? (
								<CalendarDatePicker
									value={form.date}
									onChange={(d) => handleChange("date", d)}
								/>
							) : (
								<DateTimePicker
									mode="date"
									value={form.date}
									onChange={(d) => handleChange("date", d)}
								/>
							)}
						</FormField>
						<RecurrenceSelectSection
							initialValue={form.recurrenceRule}
							onDelete={() => handleChange("recurrenceRule", undefined)}
							date={form.date}
							onSave={(r) => handleChange("recurrenceRule", r)}
						/>
						{jobPlaces.length > 1 && (
							<TouchableOpacity
								style={styles.placeRow}
								onPress={() => setSelectingPlaceTarget("day")}
								activeOpacity={0.7}
								hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
							>
								<MapPin
									size={18}
									color={
										dayPlaceIds.length > 0 ? colors.primary : colors.textMuted
									}
								/>
								<Text
									style={[
										styles.placeSummaryText,
										{
											color:
												dayPlaceIds.length > 0 ? colors.text : colors.textMuted,
										},
									]}
									numberOfLines={1}
								>
									{formatPlaceSummary(dayPlaceIds)}
								</Text>
								{dayPlaceIds.length > 0 && (
									<TouchableOpacity
										onPress={(e) => {
											e.stopPropagation();
											handleChange("jobPlaceIds", []);
											handleChange("jobPlaceId", null);
										}}
										hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
										style={styles.placeRemoveBtn}
										activeOpacity={0.6}
									>
										<X size={16} color={colors.textMuted} />
									</TouchableOpacity>
								)}
							</TouchableOpacity>
						)}
					</View>
				</Section>

				<Section title={t("shift.section")} Icon={Clock}>
					<View surface="transparent" style={styles.shiftList}>
						{form.shifts.map((shift: ShiftForm["shifts"][0], index: number) => (
							<View
								key={index}
								surface="background"
								style={[
									styles.shiftCard,
									{
										borderColor: colors.border,
										borderLeftColor: colors.primary,
									},
								]}
							>
								<View surface="transparent" style={styles.shiftHeader}>
									<Text variant="subheading" style={styles.shiftTitle}>
										{t("shift.item", { number: index + 1 })}
									</Text>
									<View surface="transparent" style={styles.shiftActions}>
										{/* Most shifts on a day differ only by their hours, so a
                        copy is quicker than filling the card in again. */}
										<TouchableOpacity
											onPress={() => duplicateShift(index)}
											hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
											accessibilityLabel={t("duplicateShift")}
											style={styles.shiftActionBtn}
											activeOpacity={0.6}
										>
											<Copy size={16} color={colors.textMuted} />
										</TouchableOpacity>
										{form.shifts.length > 1 && (
											<TouchableOpacity
												onPress={() => removeShift(index)}
												hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
												accessibilityLabel={t("removeShift")}
												style={styles.shiftActionBtn}
												activeOpacity={0.6}
											>
												<Trash2 size={16} color={colors.textMuted} />
											</TouchableOpacity>
										)}
									</View>
								</View>

								<View surface="transparent" style={styles.fieldRow}>
									<View surface="transparent" style={styles.fieldHalf}>
										<FormField label={t("startTime.label")}>
											<DateTimePicker
												mode="time"
												value={shift.startTime}
												onChange={(d) =>
													handleChangeShifts(index, "startTime", d)
												}
											/>
										</FormField>
									</View>
									<View surface="transparent" style={styles.fieldHalf}>
										<FormField label={t("endTime.label")}>
											<DateTimePicker
												mode="time"
												value={shift.endTime}
												onChange={(d) =>
													handleChangeShifts(index, "endTime", d)
												}
											/>
										</FormField>
									</View>
								</View>

								<View surface="transparent" style={styles.fieldRow}>
									<View surface="transparent" style={styles.fieldHalf}>
										<FormField label={t("paymentAmount.label")}>
											<Input
												leftIcon={
													<DollarSign size={16} color={colors.textMuted} />
												}
												placeholder={t("paymentAmount.placeholder")}
												value={
													shift.paymentAmount
														? shift.paymentAmount.toLocaleString("vi-VN")
														: ""
												}
												keyboardType="numeric"
												onChangeText={(v) => {
													const digits = v.replace(/[^0-9]/g, "");
													handleChangeShifts(
														index,
														"paymentAmount",
														digits ? Number(digits) : undefined,
													);
												}}
											/>
										</FormField>
									</View>
									<View surface="transparent" style={styles.fieldHalf}>
										<FormField label={t("maxPaymentAmount.label")} errorMessage={errors.maxPayment?.[index]}>
											<Input
												leftIcon={
													<DollarSign size={16} color={colors.textMuted} />
												}
												placeholder={t("maxPaymentAmount.placeholder")}
												value={
													shift.maxPaymentAmount
														? shift.maxPaymentAmount.toLocaleString("vi-VN")
														: ""
												}
												keyboardType="numeric"
												onChangeText={(v) => {
													const digits = v.replace(/[^0-9]/g, "");
													handleChangeShifts(
														index,
														"maxPaymentAmount",
														digits ? Number(digits) : undefined,
													);
												}}
											/>
										</FormField>
									</View>
								</View>

								<FormField label={t("numberOfWorkers.label")}>
									<Input
										leftIcon={<Users size={16} color={colors.textMuted} />}
										placeholder={t("numberOfWorkers.placeholder")}
										value={shift.numberOfWorkers?.toString() ?? ""}
										keyboardType="numeric"
										onChangeText={(v) =>
											handleChangeShifts(
												index,
												"numberOfWorkers",
												v ? Number(v) : undefined,
											)
										}
									/>
								</FormField>

								<FormField
									label={t("workDuration.label")}
									errorMessage={errors.workDuration?.[index]}
								>
									<View surface="transparent" style={styles.durationRow}>
										<View surface="transparent" style={styles.durationInput}>
											<Input
												leftIcon={
													<Hourglass size={16} color={colors.textMuted} />
												}
												placeholder={t("workDuration.placeholder")}
												value={shift.workDurationMinutes?.toString() ?? ""}
												keyboardType="numeric"
												onChangeText={(v) =>
													handleChangeShifts(
														index,
														"workDurationMinutes",
														v ? Number(v) : undefined,
													)
												}
											/>
										</View>
										{/* What this field is for is not obvious from its name, so
                        the explanation is a tap away rather than a paragraph
                        under every shift card. */}
										<Popover>
											<PopoverTrigger>
												<View
													surface="transparent"
													style={[
														styles.helpBtn,
														{ borderColor: colors.border },
													]}
												>
													<Info size={16} color={colors.textMuted} />
												</View>
											</PopoverTrigger>
											<PopoverContent side="top" align="end">
												<Text variant="muted" style={styles.helpText}>
													{t("workDuration.help")}
												</Text>
											</PopoverContent>
										</Popover>
									</View>
								</FormField>

								{/* This shift's own: what workers should know about it. */}
								<FormField label={t("notes.label")}>
									<Input
										leftIcon={<StickyNote size={16} color={colors.textMuted} />}
										ref={(input) => {
											notesInputs.current[index] = input;
										}}
										onFocus={() => revealNotes(index)}
										value={shift.notes ?? ""}
										onChangeText={(notes) =>
											handleChangeShifts(index, "notes", notes)
										}
										placeholder={t("notes.placeholder")}
										textarea={3}
										maxRows={8}
										maxLength={1000}
									/>
								</FormField>

								<View
									surface="transparent"
									style={[
										styles.approvalRow,
										{ borderTopColor: colors.border },
									]}
								>
									<View surface="transparent" style={styles.approvalText}>
										<Text style={styles.approvalLabel}>
											{t("approvalRequired.label")}
										</Text>
										<Text
											style={[styles.approvalHint, { color: colors.textMuted }]}
										>
											{t("approvalRequired.description")}
										</Text>
									</View>
									<Switch
										checked={shift.approvalRequired ?? true}
										onCheckedChange={(v) =>
											handleChangeShifts(index, "approvalRequired", v)
										}
									/>
								</View>

								{/* Still findable once started, for as long as it runs.
                    Only offered for a one-off shift starting soon — see
                    `canBeUrgent`; a series or a far-off shift is not urgent. */}
								{canShiftBeUrgent(form, shift) && (
									<View
										surface="transparent"
										style={[
											styles.approvalRow,
											{ borderTopColor: colors.border },
										]}
									>
										<View surface="transparent" style={styles.approvalText}>
											<View
												surface="transparent"
												style={{
													flexDirection: "row",
													alignItems: "center",
													gap: 6,
												}}
											>
												<Zap size={14} color={colors.danger} />
												<Text style={styles.approvalLabel}>
													{t("isUrgent.label")}
												</Text>
											</View>
											<Text
												style={[
													styles.approvalHint,
													{ color: colors.textMuted },
												]}
											>
												{t("isUrgent.description")}
											</Text>
										</View>
										<Switch
											checked={shift.isUrgent ?? false}
											onCheckedChange={(v) =>
												handleChangeShifts(index, "isUrgent", v)
											}
										/>
									</View>
								)}

								<RecurrenceSelectSection
									isShiftRecurrence
									initialValue={shift.recurrenceRule}
									defaultRecurrence={form.recurrenceRule}
									onExcludeFromRecurrence={() =>
										handleChangeShifts(index, "recurrenceRule", null)
									}
									onDelete={() =>
										handleChangeShifts(index, "recurrenceRule", undefined)
									}
									date={form.date}
									onSave={(r) => handleChangeShifts(index, "recurrenceRule", r)}
								/>

								{jobPlaces.length > 1 &&
									(() => {
										const hasCustomPlace =
											shift.jobPlaceIds !== undefined || !!shift.jobPlaceId;
										const customPlaceIds =
											shift.jobPlaceIds !== undefined
												? shift.jobPlaceIds
												: shift.jobPlaceId
													? [shift.jobPlaceId]
													: [];
										const isFollowingDayPlace = !hasCustomPlace;
										const isOverriddenToAllPlaces =
											hasCustomPlace &&
											customPlaceIds.length === 0 &&
											dayPlaceIds.length > 0;
										const isHighlighted =
											(hasCustomPlace && customPlaceIds.length > 0) ||
											(isFollowingDayPlace && dayPlaceIds.length > 0);
										const showClearBtn = hasCustomPlace;
										const placeSummary = hasCustomPlace
											? formatPlaceSummary(customPlaceIds)
											: t("place.followDay", {
													defaultValue: "Mặc định (theo ngày)",
												});

										return (
											<TouchableOpacity
												style={styles.placeRow}
												onPress={() => setSelectingPlaceTarget(index)}
												activeOpacity={0.7}
												hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
											>
												<MapPin
													size={18}
													color={
														isHighlighted ? colors.primary : colors.textMuted
													}
												/>
												<Text
													style={[
														styles.placeSummaryText,
														{
															color:
																isHighlighted || isOverriddenToAllPlaces
																	? colors.text
																	: colors.textMuted,
														},
													]}
													numberOfLines={1}
												>
													{placeSummary}
												</Text>
												{showClearBtn && (
													<TouchableOpacity
														onPress={(e) => {
															e.stopPropagation();
															handleChangeShifts(
																index,
																"jobPlaceIds",
																undefined,
															);
															handleChangeShifts(
																index,
																"jobPlaceId",
																undefined,
															);
														}}
														hitSlop={{
															top: 8,
															bottom: 8,
															left: 8,
															right: 8,
														}}
														style={styles.placeRemoveBtn}
														activeOpacity={0.6}
													>
														<X size={16} color={colors.textMuted} />
													</TouchableOpacity>
												)}
											</TouchableOpacity>
										);
									})()}
							</View>
						))}
					</View>

					<TouchableOpacity
						onPress={addShift}
						activeOpacity={0.7}
						style={[
							styles.addShiftBtn,
							{
								borderColor: colors.border,
								backgroundColor: colors.background,
							},
						]}
					>
						<Plus size={18} color={colors.primary} />
						<Text style={[styles.addShiftLabel, { color: colors.primary }]}>
							{t("addShift")}
						</Text>
					</TouchableOpacity>
				</Section>
			</ScrollView>

			<ConfirmModal
				onConfirm={() => handleSuccess("add more")}
				onCancel={() => handleSuccess("go back")}
				title={t("success.title")}
				cancelLabel={t("common:back")}
				confirmLabel={t("common:continue")}
				description={t("success.description")}
				visible={showSuccess}
			/>

			{jobPlaces.length > 1 && (
				<ModalUI
					visible={selectingPlaceTarget !== null}
					onVisibleChange={(v) => {
						if (!v) setSelectingPlaceTarget(null);
					}}
				>
					{selectingPlaceTarget !== null &&
						(() => {
							const isDayTarget = selectingPlaceTarget === "day";
							const activeShift =
								typeof selectingPlaceTarget === "number"
									? form.shifts[selectingPlaceTarget]
									: null;
							if (!isDayTarget && !activeShift) return null;

							const hasCustomPlace =
								!isDayTarget &&
								activeShift !== null &&
								(activeShift.jobPlaceIds !== undefined ||
									!!activeShift.jobPlaceId);

							const selectedPlaceIds = isDayTarget
								? dayPlaceIds
								: hasCustomPlace && activeShift
									? activeShift.jobPlaceIds !== undefined
										? activeShift.jobPlaceIds
										: activeShift.jobPlaceId
											? [activeShift.jobPlaceId]
											: []
									: dayPlaceIds;

							const isAllPlacesSelected = selectedPlaceIds.length === 0;

							const updateSelectedPlaces = (nextIds: string[]) => {
								if (isDayTarget) {
									handleChange("jobPlaceIds", nextIds);
									handleChange(
										"jobPlaceId",
										nextIds.length === 1 ? nextIds[0] : null,
									);
								} else if (typeof selectingPlaceTarget === "number") {
									handleChangeShifts(
										selectingPlaceTarget,
										"jobPlaceIds",
										nextIds,
									);
									handleChangeShifts(
										selectingPlaceTarget,
										"jobPlaceId",
										nextIds.length === 1 ? nextIds[0] : null,
									);
								}
							};

							return (
								<View style={styles.modalContainer}>
									<View style={styles.modalHeader}>
										<View
											surface="transparent"
											style={{
												flexDirection: "row",
												alignItems: "center",
												gap: 8,
											}}
										>
											<Text style={[styles.modalTitle, { color: colors.text }]}>
												{t("place.label", {
													defaultValue: "Địa điểm làm việc",
												})}
											</Text>
											<View
												surface="transparent"
												style={[
													styles.countBadge,
													{ backgroundColor: colors.primarySubtle },
												]}
											>
												<Text
													style={[
														styles.countBadgeText,
														{ color: colors.primary },
													]}
												>
													{isAllPlacesSelected
														? t("place.allPlaces", { defaultValue: "Tất cả" })
														: selectedPlaceIds.length}
												</Text>
											</View>
										</View>
										<TouchableOpacity
											onPress={() => setSelectingPlaceTarget(null)}
											style={styles.closeBtn}
											hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
										>
											<X size={20} color={colors.text} />
										</TouchableOpacity>
									</View>

									<ScrollView
										contentContainerStyle={{ paddingVertical: 4 }}
										showsVerticalScrollIndicator={false}
									>
										{/* Option: Tất cả địa điểm */}
										<TouchableOpacity
											onPress={() => updateSelectedPlaces([])}
											style={[
												styles.placeListItem,
												{
													borderBottomColor: colors.border,
													backgroundColor: isAllPlacesSelected
														? isDark
															? colors.surface
															: "#f0fdf4"
														: "transparent",
												},
											]}
											activeOpacity={0.7}
										>
											<Compass
												size={18}
												color={
													isAllPlacesSelected
														? isDark
															? colors.primary
															: "#16a34a"
														: colors.textMuted
												}
												style={{ marginTop: 2 }}
											/>
											<View
												surface="transparent"
												style={styles.placeListItemText}
											>
												<Text
													style={[
														styles.placeListItemName,
														{
															color: isAllPlacesSelected
																? colors.primary
																: colors.text,
														},
													]}
												>
													{t("place.allPlaces", {
														defaultValue: "Tất cả địa điểm",
													})}
												</Text>
												<Text
													variant="muted"
													style={styles.placeListItemAddress}
												>
													{t("place.allPlacesDesc", {
														defaultValue:
															"Áp dụng cho tất cả địa điểm của công việc này",
													})}
												</Text>
											</View>
											<View
												surface="transparent"
												style={[
													styles.checkbox,
													isAllPlacesSelected
														? {
																backgroundColor: colors.primary,
																borderColor: colors.primary,
															}
														: { borderColor: colors.border },
												]}
											>
												{isAllPlacesSelected && <Check size={14} color="#fff" />}
											</View>
										</TouchableOpacity>

										{/* Each job place */}
										{jobPlaces.map((p) => {
											const isSelected = selectedPlaceIds.includes(p.id);
											return (
												<TouchableOpacity
													key={p.id}
													onPress={() => {
														let nextIds: string[];
														if (isAllPlacesSelected) {
															nextIds = [p.id];
														} else if (isSelected) {
															nextIds = selectedPlaceIds.filter(
																(id) => id !== p.id,
															);
														} else {
															nextIds = [...selectedPlaceIds, p.id];
														}
														updateSelectedPlaces(nextIds);
													}}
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
														style={{ marginTop: 2 }}
													/>
													<View
														surface="transparent"
														style={styles.placeListItemText}
													>
														{p.name && (
															<Text
																style={[
																	styles.placeListItemName,
																	{
																		color: isSelected
																			? colors.primary
																			: colors.text,
																	},
																]}
															>
																{p.name}
															</Text>
														)}
														<Text
															variant="muted"
															style={styles.placeListItemAddress}
														>
															{p.address}
														</Text>
													</View>
													<View
														surface="transparent"
														style={[
															styles.checkbox,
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
									</ScrollView>

									<View surface="transparent" style={styles.modalFooter}>
										{!isDayTarget &&
											typeof selectingPlaceTarget === "number" &&
											hasCustomPlace && (
												<Button
													onPress={() => {
														handleChangeShifts(
															selectingPlaceTarget,
															"jobPlaceIds",
															undefined,
														);
														handleChangeShifts(
															selectingPlaceTarget,
															"jobPlaceId",
															undefined,
														);
														setSelectingPlaceTarget(null);
													}}
													variant="outline"
												>
													{t("place.followDay", {
														defaultValue: "Mặc định (theo ngày)",
													})}
												</Button>
											)}
										<Button
											onPress={() => setSelectingPlaceTarget(null)}
											variant="default"
										>
											{t("common:done", { defaultValue: "Xong" })}
										</Button>
									</View>
								</View>
							);
						})()}
				</ModalUI>
			)}

			<BottomStickyContainer
				onHeightChange={setFooterHeight}
				handlePadding={false}
				// The notes box is for writing; a bar sitting on the keyboard only
				// takes the room left to see it.
				liftWithKeyboard={false}
			>
				<View surface="transparent" style={styles.buttonRow}>
					<Button
						onPress={() => {
							if (router.canGoBack()) {
								router.back();
							} else {
								router.replace("/employer");
							}
						}}
						variant="outline"
						style={styles.actionBtn}
					>
						{t("common:back")}
					</Button>
					<Button
						loading={isSubmiting}
						onPress={() => handleSubmit()}
						style={styles.actionBtn}
					>
						{t("common:create")}
					</Button>
				</View>
			</BottomStickyContainer>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	scrollContent: {
		padding: 16,
		gap: 28,
	},
	dateCard: {
		borderWidth: 1,
		borderRadius: 12,
		padding: 16,
		gap: 8,
	},
	shiftList: {
		gap: 16,
	},
	shiftCard: {
		borderWidth: 1,
		borderLeftWidth: 4,
		borderRadius: 12,
		padding: 16,
		gap: 16,
	},
	shiftHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	shiftTitle: {
		fontSize: 15,
	},
	shiftActions: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
	},
	shiftActionBtn: {
		width: 28,
		height: 28,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 6,
	},
	fieldRow: {
		flexDirection: "row",
		gap: 12,
	},
	approvalRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
		paddingTop: 16,
		borderTopWidth: 1,
	},
	approvalText: {
		flex: 1,
		gap: 2,
	},
	approvalLabel: {
		fontSize: 14,
		fontWeight: "600",
	},
	approvalHint: {
		fontSize: 12,
		lineHeight: 16,
	},
	fieldHalf: {
		flex: 1,
	},
	durationRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	durationInput: {
		flex: 1,
	},
	helpBtn: {
		width: 40,
		height: 40,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 1,
		borderRadius: 10,
	},
	helpText: {
		fontSize: 13,
		lineHeight: 19,
	},
	addShiftBtn: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		marginTop: 4,
		borderWidth: 2,
		borderStyle: "dashed",
		borderRadius: 12,
		paddingVertical: 14,
	},
	addShiftLabel: {
		fontSize: 14,
		fontWeight: "600",
	},
	buttonRow: {
		flexDirection: "row",
		gap: 12,
		width: "100%",
	},
	actionBtn: {
		flex: 1,
	},
	placeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 4,
	},
	placeSummaryText: {
		flex: 1,
		fontSize: 15,
		fontWeight: "500",
	},
	placeRemoveBtn: {
		marginLeft: "auto",
		padding: 4,
	},
	modalContainer: {
		margin: 16,
		maxHeight: 520,
	},
	modalHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		marginBottom: 12,
		paddingBottom: 12,
		borderBottomWidth: 1,
		borderBottomColor: "rgba(0,0,0,0.05)",
	},
	modalTitle: {
		fontSize: 18,
		fontWeight: "700",
	},
	countBadge: {
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 999,
	},
	countBadgeText: {
		fontSize: 12,
		fontWeight: "700",
	},
	closeBtn: {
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
	checkbox: {
		width: 22,
		height: 22,
		borderRadius: 6,
		borderWidth: 1.5,
		alignItems: "center",
		justifyContent: "center",
	},
	modalFooter: {
		marginTop: 12,
		paddingTop: 8,
		gap: 8,
		borderTopWidth: StyleSheet.hairlineWidth,
		borderTopColor: "rgba(0,0,0,0.08)",
	},
});

