import { router, Stack, useLocalSearchParams } from "expo-router";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import { Check, ChevronLeft, Plus, Trash2, X } from "lucide-react-native";
import { useState } from "react";
import {
	ActivityIndicator,
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import SlotApi from "@/api/slot.api";
import LoadingScreen from "@/components/screens/Loading";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { SlotType } from "@/entities/slot.entity";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { setShiftSlots } from "@/features/shift-detail-employer/shift-detail.actions";
import { useShiftDetail } from "@/features/shift-detail-employer/shift-detail.query";

// ── Inline editable slot row ──────────────────────────────────────────────────

/**
 * One slot. What is typed goes straight to the page's list — the footer's
 * "Lưu" saves what is in the boxes whether or not ✓ was tapped. It used to
 * keep the text to itself until ✓, so saving a new slot without ticking it
 * first saw an empty name and did nothing.
 */
const SlotRow = ({
	slot,
	onChange,
	onDelete,
}: {
	slot: SlotType;
	onChange: (id: string, patch: Pick<SlotType, "title" | "amount">) => void;
	onDelete: (id: string) => void;
}) => {
	const [isEditing, setIsEditing] = useState(slot.id.startsWith("temp-"));
	// How it stood when editing began — ✕ puts it back.
	const [snapshot, setSnapshot] = useState(slot);

	const startEditing = () => {
		setSnapshot(slot);
		setIsEditing(true);
	};

	const handleDone = () => {
		if (!slot.title.trim()) return;
		setIsEditing(false);
	};

	const handleCancel = () => {
		// A new row never given a name: ✕ removes it.
		if (slot.id.startsWith("temp-") && !snapshot.title.trim())
			return onDelete(slot.id);
		onChange(slot.id, { title: snapshot.title, amount: snapshot.amount });
		setIsEditing(false);
	};

	if (isEditing) {
		return (
			<View surface="transparent" style={styles.editRow}>
				<Input
					value={slot.title}
					onChangeText={(title) =>
						onChange(slot.id, { title, amount: slot.amount })
					}
					placeholder="Tên slot"
					autoFocus
					containerStyle={styles.inputFlex}
					style={styles.inputCompactText}
				/>
				<Input
					value={slot.amount?.toString() ?? ""}
					onChangeText={(text) => {
						const digits = text.replace(/[^0-9]/g, "");
						onChange(slot.id, {
							title: slot.title,
							amount: digits ? parseInt(digits, 10) : null,
						});
					}}
					placeholder="SL"
					keyboardType="number-pad"
					containerStyle={styles.inputSmall}
					style={styles.inputCompactText}
				/>
				<TouchableOpacity
					onPress={handleDone}
					style={[styles.iconBtn, styles.iconBtnGreen]}
					activeOpacity={0.7}
				>
					<Check size={15} color="#ffffff" />
				</TouchableOpacity>
				<TouchableOpacity
					onPress={handleCancel}
					style={[styles.iconBtn, styles.iconBtnGray]}
					activeOpacity={0.7}
				>
					<X size={15} color="#6b7280" />
				</TouchableOpacity>
			</View>
		);
	}

	return (
		<TouchableOpacity
			onPress={startEditing}
			style={styles.slotRow}
			activeOpacity={0.7}
		>
			<View surface="transparent" style={styles.slotDot} />
			<Text style={styles.slotTitle} numberOfLines={1}>
				{slot.title}
			</Text>
			{slot.amount != null && (
				<View surface="transparent" style={styles.amountBadge}>
					<Text style={styles.amountText}>×{slot.amount}</Text>
				</View>
			)}
			<TouchableOpacity
				onPress={() => onDelete(slot.id)}
				hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
				style={styles.deleteBtn}
			>
				<Trash2 size={14} color="#ef4444" />
			</TouchableOpacity>
		</TouchableOpacity>
	);
};

// ── Page ──────────────────────────────────────────────────────────────────────

/**
 * The shift's slots — add, rename, resize, remove — on a page of its own,
 * opened from the shift's edit page.
 *
 * The editor mounts only once the shift is in hand: it takes the slots as
 * they are when it opens, and opened cold — a deep link — it would otherwise
 * start from an empty list and save that.
 */
export default function ShiftSlotsView() {
	const { shiftId } = useLocalSearchParams<{ shiftId: string }>();
	const shiftDetail = useShiftDetail(shiftId).data;
	if (!shiftDetail) return <LoadingScreen />;
	return <SlotEditor shiftId={shiftId} />;
}

const onClose = () => goBackOrHome(typeof window !== "undefined" ? window.location.pathname : "/employer");

const SlotEditor = ({ shiftId }: { shiftId: string }) => {
	const [isSaving, setIsSaving] = useState(false);
	// A page now, not a modal: the footer sits over the home indicator itself.
	const insets = useSafeAreaInsets();
	const { token } = useAuth();
	const { isDesktop } = useResponsive();

	// The page above has read it; this only watches.
	const shiftDetail = useShiftDetail(shiftId, { fetch: false }).data;

	const storeSlots: SlotType[] = (shiftDetail?.slots || []).map((slot) => ({
		...slot,
		shiftId,
	}));

	// Taken once: the editor is mounted afresh each time the page opens, and a
	// re-read landing while it is open must not throw away what was typed.
	const [localSlots, setLocalSlots] = useState<SlotType[]>(storeSlots);

	const handleAddNew = () => {
		const newSlot: SlotType = {
			id: `temp-${Date.now()}`,
			title: "",
			amount: null,
			shiftId,
		};
		setLocalSlots((prev) => [...prev, newSlot]);
	};

	const handleChangeRow = (
		id: string,
		patch: Pick<SlotType, "title" | "amount">,
	) => {
		setLocalSlots((prev) =>
			prev.map((s) => (s.id === id ? { ...s, ...patch } : s)),
		);
	};

	const handleDeleteRow = (id: string) => {
		setLocalSlots((prev) => prev.filter((s) => s.id !== id));
	};

	const handleSaveAll = async () => {
		if (isSaving) return;
		const slots = localSlots
			.map((s) => ({ ...s, title: s.title.trim() }))
			// A new row left blank is just an unused line, not a slot.
			.filter((s) => !(s.id.startsWith("temp-") && !s.title));
		// An existing slot emptied out: say so rather than doing nothing.
		if (slots.some((s) => !s.title)) {
			Toast.show({ type: "error", text1: "Tên slot không được để trống" });
			return;
		}

		setIsSaving(true);

		const originalIds = new Set(storeSlots.map((s) => s.id));
		const currentIds = new Set(slots.map((s) => s.id));

		const added = slots.filter((s) => !originalIds.has(s.id));
		const removed = storeSlots.filter((s) => !currentIds.has(s.id));
		const modified = slots.filter((s) => {
			const orig = storeSlots.find((o) => o.id === s.id);
			return orig && (orig.title !== s.title || orig.amount !== s.amount);
		});

		try {
			let newSlotsFromServer: SlotType[] = [];
			if (added.length > 0) {
				newSlotsFromServer = await SlotApi.post({
					shiftId,
					data: added.map((s) => ({ title: s.title, amount: s.amount })),
					token: token!,
				});
			}
			if (modified.length > 0) {
				await SlotApi.patch({
					data: modified.map((s) => ({
						id: s.id,
						title: s.title,
						amount: s.amount,
					})),
					token: token!,
				});
			}
			if (removed.length > 0) {
				await SlotApi.delete({
					slotIds: removed.map((s) => s.id),
					token: token!,
				});
			}

			const updatedSlots = [
				...slots.filter(
					(s) =>
						!s.id.startsWith("temp-") && !modified.some((m) => m.id === s.id),
				),
				...modified,
				...newSlotsFromServer.map((s) => ({ ...s, shiftId })),
			];

			setShiftSlots(shiftId, updatedSlots);
			onClose();
		} catch (error) {
			// Stays open with what was typed, rather than closing as if it saved.
			console.error("Failed to save slots:", error);
			Toast.show({
				type: "error",
				text1: "Không lưu được slot, vui lòng thử lại",
			});
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<View surface="background" style={styles.page}>
			{/* The title sits in the stack header, on the right opposite the back
          arrow, rather than taking a band of its own under it. */}
			<Stack.Screen
				options={{
					headerTitle: "",
					headerRight: () => (
						<View surface="transparent" style={styles.header}>
							<Text variant="subheading" style={styles.headerTitle}>
								Suất / Slot
							</Text>
							<Text variant="muted" style={styles.headerDesc}>
								Quản lý các slot trong ca này
							</Text>
						</View>
					),
				}}
			/>

			{isDesktop && (
				<View surface="transparent" style={styles.desktopHeader}>
					<Pressable
						onPress={onClose}
						accessibilityRole="button"
						accessibilityLabel="Quay lại"
						style={styles.backBtn}
					>
						<ChevronLeft size={24} color="#2563eb" />
					</Pressable>
					<View surface="transparent" style={styles.desktopHeaderText}>
						<Text variant="subheading" style={styles.desktopHeaderTitle}>
							Suất / Slot
						</Text>
						<Text variant="muted" style={styles.desktopHeaderDesc}>
							Quản lý các slot trong ca này
						</Text>
					</View>
				</View>
			)}

			<KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
				<ScrollView
					contentContainerStyle={[
						styles.scrollContent,
						isDesktop && styles.desktopWrap,
					]}
					keyboardShouldPersistTaps="handled"
					showsVerticalScrollIndicator={false}
				>
					{localSlots.length === 0 ? (
						<View surface="transparent" style={styles.empty}>
							<Text style={styles.emptyText}>Chưa có slot nào</Text>
							<Text variant="muted" style={styles.emptySubtext}>
								Nhấn + để thêm slot đầu tiên
							</Text>
						</View>
					) : (
						localSlots.map((slot) => (
							<SlotRow
								key={slot.id}
								slot={slot}
								onChange={handleChangeRow}
								onDelete={handleDeleteRow}
							/>
						))
					)}

					{/* Add row button */}
					<TouchableOpacity
						onPress={handleAddNew}
						style={styles.addBtn}
						activeOpacity={0.7}
					>
						<Plus size={15} color="#2563eb" />
						<Text style={styles.addBtnText}>Thêm slot</Text>
					</TouchableOpacity>
				</ScrollView>
			</KeyboardAvoidingView>

			{/* Footer */}
			<View
				surface="transparent"
				style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}
			>
				<View style={[styles.footerInner, isDesktop && styles.desktopWrap]}>
					<TouchableOpacity
						onPress={onClose}
						disabled={isSaving}
						style={[styles.footerBtn, styles.cancelBtn]}
						activeOpacity={0.7}
					>
						<Text style={styles.cancelLabel}>Hủy</Text>
					</TouchableOpacity>
					<TouchableOpacity
						onPress={handleSaveAll}
						disabled={isSaving}
						style={[
							styles.footerBtn,
							styles.saveBtn,
							isSaving && styles.btnDisabled,
						]}
						activeOpacity={0.8}
					>
						{isSaving ? <ActivityIndicator size="small" color="#ffffff" /> : null}
						<Text style={styles.saveLabel}>
							{isSaving ? "Đang lưu..." : "Lưu"}
						</Text>
					</TouchableOpacity>
				</View>
			</View>
		</View>
	);
};

const styles = StyleSheet.create({
	page: { flex: 1 },
	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		maxWidth: 680,
		width: "100%",
		alignSelf: "center",
		paddingHorizontal: 16,
		paddingTop: 16,
		paddingBottom: 8,
	},
	desktopHeaderText: {
		flex: 1,
		gap: 2,
	},
	desktopHeaderTitle: {
		fontSize: 20,
		fontWeight: "700",
	},
	desktopHeaderDesc: {
		fontSize: 13,
	},
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	desktopWrap: {
		maxWidth: 680,
		width: "100%",
		alignSelf: "center",
	},
	footerInner: {
		flexDirection: "row",
		gap: 10,
		width: "100%",
	},
	// Header
	header: {
		gap: 1,
		alignItems: "flex-end",
		paddingRight: Platform.OS === "web" ? 12 : 0,
	},
	headerTitle: { fontSize: 16 },
	headerDesc: { fontSize: 12 },

	// Loading
	loadingBox: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingVertical: 32,
	},
	loadingText: { fontSize: 13 },

	scrollContent: { paddingHorizontal: 16, paddingVertical: 12, gap: 6 },

	// Slot row (display)
	slotRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 12,
		paddingVertical: 10,
		backgroundColor: "#f9fafb",
		borderRadius: 10,
		borderWidth: 1,
		borderColor: "#e5e7eb",
	},
	slotDot: {
		width: 8,
		height: 8,
		borderRadius: 4,
		backgroundColor: "#a855f7",
		flexShrink: 0,
	},
	slotTitle: {
		flex: 1,
		fontSize: 14,
		fontWeight: "500",
		color: "#111827",
	},
	amountBadge: {
		backgroundColor: "#e0f2fe",
		paddingHorizontal: 7,
		paddingVertical: 2,
		borderRadius: 6,
	},
	amountText: { fontSize: 12, fontWeight: "600", color: "#0284c7" },
	deleteBtn: { padding: 2 },

	// Edit row
	editRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	// containerStyle overrides passed to Input
	inputFlex: { flex: 1, height: 40, borderRadius: 8 },
	inputSmall: { width: 72, height: 40, borderRadius: 8 },
	inputCompactText: { fontSize: 14 },

	iconBtn: {
		width: 40,
		height: 40,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
	},
	iconBtnGreen: { backgroundColor: "#22c55e" },
	iconBtnGray: {
		backgroundColor: "#f3f4f6",
		borderWidth: 1,
		borderColor: "#e5e7eb",
	},

	// Empty
	empty: {
		alignItems: "center",
		paddingVertical: 28,
		gap: 4,
	},
	emptyText: { fontSize: 14, fontWeight: "600", color: "#374151" },
	emptySubtext: { fontSize: 12 },

	// Add button
	addBtn: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		borderWidth: 1.5,
		borderColor: "#2563eb",
		borderStyle: "dashed",
		borderRadius: 8,
		paddingVertical: 9,
		marginTop: 4,
	},
	addBtnText: { fontSize: 13, fontWeight: "600", color: "#2563eb" },

	// Footer
	footer: {
		flexDirection: "row",
		gap: 10,
		paddingHorizontal: 16,
		paddingVertical: 12,
		borderTopWidth: StyleSheet.hairlineWidth,
		borderTopColor: "#e5e7eb",
	},
	footerBtn: {
		flex: 1,
		height: 44,
		borderRadius: 8,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
	},
	cancelBtn: {
		borderWidth: 1,
		borderColor: "#d1d5db",
		backgroundColor: "#ffffff",
	},
	cancelLabel: { fontSize: 14, fontWeight: "500", color: "#374151" },
	saveBtn: { backgroundColor: "#2563eb" },
	saveLabel: { fontSize: 14, fontWeight: "600", color: "#ffffff" },
	btnDisabled: { opacity: 0.5 },
});
