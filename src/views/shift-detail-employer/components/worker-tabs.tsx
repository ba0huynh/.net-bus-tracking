import { Check, UsersRound, X } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { type Decision, Decisions } from "@/common/types/action.type";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { ShiftUserStatusEnum } from "@/constants/DatabaseEnum";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { handleShiftWorker } from "@/features/shift-detail-employer/shift-detail.actions";
import type { ShiftWorkerType } from "@/features/shift-detail-employer/shift-detail-employer.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import WorkerRow from "./worker-row";

/**
 * The shift's people, a tab at a time — laid out like the worker's own shift
 * list: a row of filter pills with counts, then the list under headings.
 *
 * The on-shift tabs group by slot, the way the worker's list groups by day.
 * Applicants waiting for a decision are approved or turned down right in
 * their tab.
 */
const Tabs = {
	OnShift: "on-shift",
	Confirmed: "confirmed",
	Approved: "approved",
	Pending: "pending",
} as const;
type Tab = (typeof Tabs)[keyof typeof Tabs];

type Slot = { id: string; title: string; amount: number | null };

export default function WorkerTabs({
	shiftId,
	slots,
	onShift,
	pending,
	selected,
	onSelect,
	onSelectMany,
	onChangeSlot,
	onBulkChangeSlot,
	onBulkRemove,
}: {
	shiftId: string;
	slots: Slot[];
	/** Approved and confirmed: everyone holding a place. */
	onShift: ShiftWorkerType[];
	pending: ShiftWorkerType[];
	selected: Set<ShiftWorkerType>;
	onSelect: (worker: ShiftWorkerType) => void;
	/** Selects exactly these, or clears the selection when they already are. */
	onSelectMany: (workers: ShiftWorkerType[]) => void;
	onChangeSlot: (worker: ShiftWorkerType) => void;
	onBulkChangeSlot: () => void;
	onBulkRemove: () => void;
}) {
	const { t } = useTranslate("view:shiftDetailEmployer.");
	const { t: tPending } = useTranslate("view:shiftPendingWorker.");
	const { colors } = useTheme();
	const { token } = useAuth();
	const [tab, setTab] = useState<Tab>(Tabs.OnShift);
	/** Applicants whose decision is on its way to the server. */
	const [deciding, setDeciding] = useState<string[]>([]);

	/**
	 * Approves or turns down an applicant on the spot. On a shift with slots,
	 * approving means choosing where they work, so the slot picker stands in for
	 * it — picking a slot approves them. The cached roster moves with the answer
	 * (see handleShiftWorker), which takes them out of this tab.
	 */
	async function decide(worker: ShiftWorkerType, action: Decision) {
		if (action === Decisions.Accept && slots.length > 0)
			return onChangeSlot(worker);
		if (!token || deciding.includes(worker.id)) return;
		setDeciding((prev) => [...prev, worker.id]);
		try {
			await handleShiftWorker({
				type: "status",
				action,
				shiftId,
				workerIds: [worker.id],
				token,
			});
		} finally {
			setDeciding((prev) => prev.filter((id) => id !== worker.id));
		}
	}

	const confirmed = onShift.filter(
		(w) => w.status === ShiftUserStatusEnum.Confirmed,
	);
	const approved = onShift.filter(
		(w) => w.status === ShiftUserStatusEnum.Approved,
	);
	const chips: { value: Tab; title: string; count: number; dot?: boolean }[] = [
		{ value: Tabs.OnShift, title: t("tabs.onShift"), count: onShift.length },
		{
			value: Tabs.Confirmed,
			title: t("tabs.confirmed"),
			count: confirmed.length,
		},
		{ value: Tabs.Approved, title: t("tabs.approved"), count: approved.length },
		// Waiting on the employer, so it carries the dot.
		{
			value: Tabs.Pending,
			title: t("tabs.pending"),
			count: pending.length,
			dot: pending.length > 0,
		},
	];

	const listed =
		tab === Tabs.Confirmed
			? confirmed
			: tab === Tabs.Approved
				? approved
				: onShift;
	const allSelected = listed.length > 0 && listed.every((w) => selected.has(w));

	/** The workers under each slot, then those in none — like days in the worker's list. */
	const groups = (() => {
		if (slots.length === 0)
			return [{ key: "all", title: null, count: null, workers: listed }];
		const result = slots.map((slot) => {
			const workers = listed.filter((w) => w.slotId === slot.id);
			const filled = onShift.filter((w) => w.slotId === slot.id).length;
			return {
				key: slot.id,
				title: slot.title,
				count: slot.amount ? `${filled}/${slot.amount}` : String(filled),
				workers,
			};
		});
		const unassigned = listed.filter(
			(w) => !slots.some((s) => s.id === w.slotId),
		);
		if (unassigned.length > 0)
			result.push({
				key: "unassigned",
				title: t("unassigned"),
				count: String(unassigned.length),
				workers: unassigned,
			});
		// A slot nobody in this tab is in says nothing here.
		return result.filter(
			(group) => group.workers.length > 0 || tab === Tabs.OnShift,
		);
	})();

	const empty = (text: string) => (
		<View
			surface="surface"
			style={[styles.empty, { borderColor: colors.border }]}
		>
			<View
				surface="transparent"
				style={[styles.emptyIcon, { backgroundColor: colors.primarySubtle }]}
			>
				<UsersRound size={22} color={colors.primary} />
			</View>
			<Text variant="muted" style={styles.emptyText}>
				{text}
			</Text>
		</View>
	);

	return (
		<View surface="transparent" style={styles.container}>
			{/* The tabs: scroll sideways rather than wrap */}
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={styles.chips}
				style={styles.chipsScroll}
			>
				{chips.map((chip) => {
					const active = chip.value === tab;
					return (
						<TouchableOpacity
							key={chip.value}
							onPress={() => {
								setTab(chip.value);
								// A selection made in one tab must not ride into another.
								onSelectMany([]);
							}}
							activeOpacity={0.7}
							accessibilityRole="button"
							accessibilityState={{ selected: active }}
							style={[
								styles.chip,
								active
									? { backgroundColor: colors.text, borderColor: colors.text }
									: { borderColor: colors.border },
							]}
						>
							<Text
								style={[
									styles.chipText,
									{ color: active ? colors.background : colors.text },
								]}
							>
								{chip.title}
							</Text>
							{chip.count > 0 && (
								<Text
									style={[
										styles.chipCount,
										{ color: active ? colors.background : colors.textMuted },
									]}
								>
									{chip.count}
								</Text>
							)}
							{chip.dot && (
								<View
									surface="transparent"
									style={[styles.dot, { backgroundColor: colors.warning }]}
								/>
							)}
						</TouchableOpacity>
					);
				})}
			</ScrollView>

			{tab === Tabs.Pending ? (
				pending.length === 0 ? (
					empty(t("emptyPending"))
				) : (
					// Decided right here, a row at a time.
					<View
						surface="surface"
						style={[styles.card, { borderColor: colors.border }]}
					>
						{pending.map((worker, i) => {
							const busy = deciding.includes(worker.id);
							return (
								<View
									key={worker.id}
									surface="transparent"
									style={[
										styles.personRow,
										i > 0 && {
											borderTopWidth: StyleSheet.hairlineWidth,
											borderTopColor: colors.border,
										},
									]}
								>
									<Image source={worker.image} style={styles.avatar} />
									<Text
										style={[styles.personName, { color: colors.text }]}
										numberOfLines={1}
									>
										{worker.name}
									</Text>
									<Button
										onPress={() => decide(worker, Decisions.Reject)}
										variant="outline"
										size="icon"
										loading={busy}
										disabled={busy}
										accessibilityLabel={tPending("reject")}
										style={[styles.decideBtn, { borderColor: colors.danger }]}
										icon={<X size={16} color={colors.danger} />}
									/>
									<Button
										onPress={() => decide(worker, Decisions.Accept)}
										size="icon"
										loading={busy}
										disabled={busy}
										accessibilityLabel={tPending("approve")}
										style={[
											styles.decideBtn,
											{ backgroundColor: colors.success },
										]}
										icon={<Check size={16} color={colors.background} />}
									/>
								</View>
							);
						})}
					</View>
				)
			) : listed.length === 0 ? (
				empty(onShift.length === 0 ? t("noWorkers") : t("emptyTab"))
			) : (
				<>
					{/* Once someone is ticked: how many, what to do with them, and
              ticking the rest of this tab. Nothing until then — a row is
              ticked by tapping it. */}
					{selected.size > 0 && (
						<View surface="transparent" style={styles.toolbar}>
							<>
								<Text style={[styles.toolbarCount, { color: colors.text }]}>
									{selected.size} {t("selected")}
								</Text>
								{slots.length > 0 && (
									<TouchableOpacity
										onPress={onBulkChangeSlot}
										style={[styles.toolbarBtn, { borderColor: colors.border }]}
										activeOpacity={0.7}
									>
										<Text
											style={[styles.toolbarBtnText, { color: colors.text }]}
										>
											{t("changeSlot")}
										</Text>
									</TouchableOpacity>
								)}
								<TouchableOpacity
									onPress={onBulkRemove}
									style={[
										styles.toolbarBtn,
										{ borderColor: colors.danger + "66" },
									]}
									activeOpacity={0.7}
								>
									<Text
										style={[styles.toolbarBtnText, { color: colors.danger }]}
									>
										{t("remove")}
									</Text>
								</TouchableOpacity>
							</>
							<TouchableOpacity
								onPress={() => onSelectMany(allSelected ? [] : listed)}
								activeOpacity={0.7}
								accessibilityRole="button"
							>
								<Text style={[styles.selectAll, { color: colors.primary }]}>
									{allSelected ? t("deselectAll") : t("selectAll")}
								</Text>
							</TouchableOpacity>
						</View>
					)}

					{groups.map((group) => (
						<View key={group.key} surface="transparent" style={styles.group}>
							{group.title && (
								<View surface="transparent" style={styles.groupHeader}>
									<Text
										style={[styles.groupTitle, { color: colors.text }]}
										numberOfLines={1}
									>
										{group.title}
									</Text>
									<Text variant="muted" style={styles.groupCount}>
										{group.count}
									</Text>
								</View>
							)}
							{group.workers.length === 0 ? (
								<Text variant="muted" style={styles.groupEmpty}>
									{t("slotEmpty")}
								</Text>
							) : (
								// Flush, so a selected row is highlighted to the card edges.
								<View
									surface="surface"
									style={[
										styles.card,
										styles.cardFlush,
										{ borderColor: colors.border },
									]}
								>
									{group.workers.map((worker, i) => (
										<View
											key={worker.id}
											surface="transparent"
											style={
												i > 0 && {
													borderTopWidth: StyleSheet.hairlineWidth,
													borderTopColor: colors.border,
												}
											}
										>
											<WorkerRow
												worker={worker}
												isSelected={selected.has(worker)}
												onSelect={onSelect}
												onChangeSlot={onChangeSlot}
											/>
										</View>
									))}
								</View>
							)}
						</View>
					))}
				</>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { gap: 14 },

	chipsScroll: { marginHorizontal: -16, flexGrow: 0 },
	chips: { paddingHorizontal: 16, gap: 8 },
	chip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 14,
		height: 34,
		borderRadius: 999,
		borderWidth: 1,
	},
	chipText: { fontSize: 13, fontWeight: "600" },
	chipCount: { fontSize: 12, fontWeight: "700" },
	dot: { width: 7, height: 7, borderRadius: 4 },

	toolbar: { flexDirection: "row", alignItems: "center", gap: 8 },
	toolbarCount: { flex: 1, fontSize: 13, fontWeight: "700" },
	toolbarBtn: {
		paddingHorizontal: 12,
		height: 30,
		borderRadius: 999,
		borderWidth: 1,
		justifyContent: "center",
	},
	toolbarBtnText: { fontSize: 12, fontWeight: "600" },
	selectAll: { fontSize: 13, fontWeight: "600", paddingVertical: 4 },

	group: { gap: 8 },
	groupHeader: {
		flexDirection: "row",
		alignItems: "baseline",
		gap: 8,
		marginTop: 2,
	},
	groupTitle: { fontSize: 16, fontWeight: "800", flexShrink: 1 },
	groupCount: { fontSize: 12, marginLeft: "auto" },
	groupEmpty: { fontSize: 13, paddingLeft: 2 },

	card: {
		borderRadius: 16,
		borderWidth: 1,
		paddingHorizontal: 8,
		paddingVertical: 4,
	},
	cardFlush: { paddingHorizontal: 0, paddingVertical: 0, overflow: "hidden" },
	personRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingVertical: 10,
		paddingHorizontal: 6,
	},
	avatar: { width: 32, height: 32, borderRadius: 16 },
	personName: { flex: 1, fontSize: 14, fontWeight: "600" },
	decideBtn: { width: 34, height: 34, borderRadius: 8 },

	empty: {
		borderRadius: 16,
		borderWidth: 1,
		padding: 28,
		alignItems: "center",
		gap: 12,
	},
	emptyIcon: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
	},
	emptyText: { textAlign: "center" },
});
