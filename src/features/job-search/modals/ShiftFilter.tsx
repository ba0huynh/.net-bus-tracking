import { Calendar, Plus, Trash2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ScrollViewInstance, ViewInstance } from "react-native";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import generateRandomId from "@/common/functions/generateRandomId";
import type { ShiftTime } from "@/common/interfaces/shift";
import BottomSheet from "@/components/bottom-sheet";
import { useTheme } from "@/hooks/contexts/theme.context";
import DateTimePicker from "../../../components/ui/DateTimePicker";
import Text from "../../../components/ui/text";
import View from "../../../components/ui/view";

interface ShiftFilterModalProps {
	visible: boolean;
	onVisibleChange: (visible: boolean) => void;
	onShiftsSelect: (shifts: ShiftTime[]) => void;
	initialShifts: ShiftTime[];
}

const ShiftFilterModal = ({
	visible,
	onVisibleChange,
	initialShifts,
	onShiftsSelect,
}: ShiftFilterModalProps) => {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const [saved, setSaved] = useState(true);
	const [dates, setDates] = useState<ShiftTime[]>(initialShifts);
	const scrollViewRef = useRef<ScrollViewInstance>(null);
	const dateCardRefs = useRef<Map<string, ViewInstance>>(new Map());

	useEffect(() => {
		(async () => {
			setDates(initialShifts);
		})();
	}, [initialShifts]);

	useEffect(() => {
		(async () => {
			if (saved) setSaved(false);
		})();
	}, [dates, saved]);

	const addDate = () => {
		const latest = dates.reduce((prev, current) => {
			return current.day > prev.day ? current : prev;
		}, dates[0] || { day: new Date(), shifts: [] });

		const nextDay = new Date(latest.day);
		nextDay.setDate(nextDay.getDate() + 1);
		nextDay.setHours(0, 0, 0, 0);

		setDates((prevDates) => [
			...prevDates,
			{ id: generateRandomId(), day: nextDay, shifts: [] },
		]);

		setTimeout(() => {
			scrollViewRef.current?.scrollToEnd({ animated: true });
		}, 100);
	};

	const removeDate = (id: string) => {
		setDates((prevDates) => prevDates.filter((date) => date.id !== id));
	};

	const addShift = (dateId: string) => {
		const now = new Date();
		const shiftIn = new Date(now);
		shiftIn.setHours(now.getHours() + 1, 0, 0, 0);

		const shiftOut = new Date(now);
		shiftOut.setHours(now.getHours() + 5, 0, 0, 0);

		setDates((prevDates) =>
			prevDates.map((date) =>
				date.id === dateId
					? {
							...date,
							shifts: [
								...date.shifts,
								{ in: shiftIn, out: shiftOut, id: generateRandomId() },
							],
						}
					: date,
			),
		);

		setTimeout(() => {
			const dateCard = dateCardRefs.current.get(dateId);
			if (dateCard) {
				dateCard.measureLayout(
					scrollViewRef.current as any,
					(_x, y, _width, height) => {
						scrollViewRef.current?.scrollTo({
							y: y + height - 200,
							animated: true,
						});
					},
					() => {},
				);
			}
		}, 100);
	};

	const removeShift = (dateId: string, shiftId: string) => {
		setDates((prevDates) =>
			prevDates.map((date) =>
				date.id === dateId
					? {
							...date,
							shifts: date.shifts.filter((s) => s.id !== shiftId),
						}
					: date,
			),
		);
	};

	const toggleFullDay = (dateId: string, isFullDay: boolean) => {
		if (isFullDay) {
			setDates((prevDates) =>
				prevDates.map((d) => (d.id === dateId ? { ...d, shifts: [] } : d)),
			);
		} else {
			addShift(dateId);
		}
	};

	const handleSave = () => {
		onShiftsSelect(dates);
		setSaved(true);
		onVisibleChange(false);
	};

	const handleClear = () => {
		setDates([]);
		onShiftsSelect([]);
		setSaved(true);
		onVisibleChange(false);
	};

	const showButtons = dates.length > 0 || initialShifts.length > 0;
	const hasAppliedFilter = initialShifts.length > 0;

	return (
		<BottomSheet visible={visible} onDismiss={() => onVisibleChange(false)}>
			<View surface="transparent" style={styles.container}>
				{/* Content - Scrollable */}
				<ScrollView
					ref={scrollViewRef}
					style={styles.scrollView}
					contentContainerStyle={styles.scrollViewContent}
					showsVerticalScrollIndicator={false}
				>
					{dates.length === 0 ? (
						<View surface="transparent" style={styles.emptyState}>
							<Calendar size={48} color={colors.border} />
							<Text variant="muted" style={styles.emptyText}>
								{t("shiftFilter.noWorkDays")}
							</Text>
							<Text variant="caption" style={styles.emptySubtext}>
								{t("shiftFilter.clickAddWorkDay")}
							</Text>
						</View>
					) : (
						<View surface="transparent" style={styles.datesList}>
							{dates.map((date) => (
								<View
									key={date.id}
									surface="transparent"
									style={styles.dateCard}
									ref={(ref) => {
										if (ref) {
											dateCardRefs.current.set(date.id, ref);
										} else {
											dateCardRefs.current.delete(date.id);
										}
									}}
								>
									<View surface="transparent" style={styles.dateHeaderRow}>
										<View surface="transparent" style={{ flex: 1 }}>
											<DateTimePicker
												mode="date"
												value={date.day}
												onChange={(d) =>
													setDates((prev) =>
														prev.map((dt) =>
															dt === date ? { ...dt, day: d } : dt,
														),
													)
												}
											/>
										</View>
										<TouchableOpacity
											style={styles.deleteDateButton}
											onPress={() => removeDate(date.id)}
										>
											<Trash2 size={16} color={colors.danger} />
										</TouchableOpacity>
									</View>

									<TouchableOpacity
										style={styles.checkboxContainer}
										onPress={() =>
											toggleFullDay(date.id, date.shifts.length > 0)
										}
									>
										<View
											surface="transparent"
											style={[
												styles.checkbox,
												{ borderColor: colors.border },
												date.shifts.length === 0 && {
													backgroundColor: colors.primary,
													borderColor: colors.primary,
												},
											]}
										>
											{date.shifts.length === 0 && (
												<Text style={styles.checkmark}>✓</Text>
											)}
										</View>
										<Text variant="default" style={styles.checkboxLabel}>
											{t("shiftFilter.fullDay")}
										</Text>
									</TouchableOpacity>

									{/* Shifts */}
									{date.shifts.length > 0 && (
										<View
											surface="transparent"
											style={[
												styles.shiftsContainer,
												{ borderLeftColor: colors.primarySubtle },
											]}
										>
											{date.shifts.map((shift) => (
												<View
													key={shift.id}
													surface="surface"
													style={[
														styles.shiftCard,
														{ backgroundColor: colors.primarySubtle },
													]}
												>
													<View
														surface="transparent"
														style={styles.timePickersRow}
													>
														<View
															surface="transparent"
															style={styles.timePickerCol}
														>
															<DateTimePicker
																value={shift.in}
																mode="time"
																onChange={(t) =>
																	setDates((prev) =>
																		prev.map((dt) =>
																			dt.id === date.id
																				? {
																						...dt,
																						shifts: dt.shifts.map((ts) =>
																							ts.id === shift.id
																								? { ...ts, in: t }
																								: ts,
																						),
																					}
																				: dt,
																		),
																	)
																}
															/>
														</View>
														<View
															surface="transparent"
															style={styles.timePickerCol}
														>
															<DateTimePicker
																value={shift.out}
																mode="time"
																onChange={(t) =>
																	setDates((prev) =>
																		prev.map((dt) =>
																			dt.id === date.id
																				? {
																						...dt,
																						shifts: dt.shifts.map((ts) =>
																							ts.id === shift.id
																								? { ...ts, out: t }
																								: ts,
																						),
																					}
																				: dt,
																		),
																	)
																}
															/>
														</View>
														<TouchableOpacity
															onPress={() => removeShift(date.id, shift.id)}
															style={styles.deleteShiftButton}
														>
															<Trash2 size={16} color={colors.danger} />
														</TouchableOpacity>
													</View>
												</View>
											))}

											<TouchableOpacity
												style={[
													styles.addShiftButton,
													{
														borderColor: colors.border,
														backgroundColor: colors.background,
													},
												]}
												onPress={() => addShift(date.id)}
											>
												<Plus size={14} color={colors.textMuted} />
												<Text variant="muted" style={styles.addShiftText}>
													{t("shiftFilter.addShift")}
												</Text>
											</TouchableOpacity>
										</View>
									)}
								</View>
							))}
						</View>
					)}

					<TouchableOpacity
						style={[
							styles.addDateButton,
							{
								borderColor: colors.border,
								backgroundColor: colors.background,
							},
						]}
						onPress={addDate}
					>
						<Plus size={16} color={colors.textMuted} />
						<Text variant="muted" style={styles.addDateText}>
							{t("shiftFilter.addWorkDay")}
						</Text>
					</TouchableOpacity>
				</ScrollView>

				{/* Footer Actions */}
				{showButtons && (
					<View
						surface="background"
						style={[styles.footer, { borderTopColor: colors.border }]}
					>
						{saved && hasAppliedFilter ? (
							<TouchableOpacity
								style={[
									styles.clearButtonFull,
									{
										borderColor: colors.border,
										backgroundColor: colors.background,
									},
								]}
								onPress={handleClear}
							>
								<Trash2 size={16} color={colors.danger} />
								<Text
									style={[styles.actionButtonText, { color: colors.danger }]}
								>
									{t("shiftFilter.clearFilter")}
								</Text>
							</TouchableOpacity>
						) : (
							<>
								{hasAppliedFilter && (
									<TouchableOpacity
										style={[
											styles.clearButton,
											{
												borderColor: colors.border,
												backgroundColor: colors.background,
											},
										]}
										onPress={handleClear}
									>
										<Trash2 size={16} color={colors.danger} />
										<Text
											style={[
												styles.actionButtonText,
												{ color: colors.danger },
											]}
										>
											{t("shiftFilter.clearFilter")}
										</Text>
									</TouchableOpacity>
								)}

								<TouchableOpacity
									style={[
										styles.applyButton,
										{ backgroundColor: colors.primary },
									]}
									onPress={handleSave}
								>
									<Text style={styles.applyButtonText}>
										{t("shiftFilter.apply")}
									</Text>
								</TouchableOpacity>
							</>
						)}
					</View>
				)}
			</View>
		</BottomSheet>
	);
};

export default ShiftFilterModal;

const styles = StyleSheet.create({
	container: {
		// No flex: a bottom sheet is sized by its content, so a flex:1 child here
		// resolves to no height and the sheet renders empty. The scroll area is
		// bounded by its own maxHeight instead.
	},
	scrollView: {
		maxHeight: 500,
	},
	scrollViewContent: {
		paddingHorizontal: 16,
		paddingVertical: 16,
	},
	emptyState: {
		alignItems: "center",
		paddingVertical: 32,
	},
	emptyText: {
		fontSize: 15,
		marginTop: 12,
	},
	emptySubtext: {
		marginTop: 4,
	},
	datesList: {
		gap: 16,
	},
	dateCard: {
		gap: 12,
	},
	dateHeaderRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	checkboxContainer: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	checkbox: {
		width: 20,
		height: 20,
		borderWidth: 2,
		borderRadius: 4,
		alignItems: "center",
		justifyContent: "center",
	},
	checkmark: {
		color: "#ffffff",
		fontSize: 12,
		fontWeight: "bold",
	},
	checkboxLabel: {
		fontSize: 14,
	},
	shiftsContainer: {
		paddingLeft: 12,
		borderLeftWidth: 2,
		gap: 12,
	},
	shiftCard: {
		borderRadius: 8,
		padding: 12,
	},
	deleteShiftButton: {
		width: 36,
		height: 44,
		alignItems: "center",
		justifyContent: "center",
	},
	timePickersRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	timePickerCol: {
		flex: 1,
		minWidth: 0,
	},
	addShiftButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		borderWidth: 1,
		borderStyle: "dashed",
		borderRadius: 6,
		paddingVertical: 8,
	},
	addShiftText: {
		fontSize: 13,
		fontWeight: "500",
	},
	deleteDateButton: {
		width: 36,
		height: 44,
		alignItems: "center",
		justifyContent: "center",
	},
	addDateButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		borderWidth: 2,
		borderStyle: "dashed",
		borderRadius: 8,
		paddingVertical: 12,
		marginTop: 8,
	},
	addDateText: {
		fontSize: 14,
		fontWeight: "500",
	},
	footer: {
		borderTopWidth: 1,
		paddingHorizontal: 16,
		paddingTop: 12,
		paddingBottom: 20,
		flexDirection: "row",
		gap: 12,
	},
	clearButton: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		paddingVertical: 12,
		borderRadius: 8,
		borderWidth: 1,
	},
	clearButtonFull: {
		width: "100%",
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		paddingVertical: 12,
		borderRadius: 8,
		borderWidth: 1,
	},
	actionButtonText: {
		fontSize: 14,
		fontWeight: "600",
	},
	applyButton: {
		flex: 1,
		paddingVertical: 12,
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 8,
	},
	applyButtonText: {
		fontSize: 14,
		color: "#ffffff",
		fontWeight: "600",
	},
});
