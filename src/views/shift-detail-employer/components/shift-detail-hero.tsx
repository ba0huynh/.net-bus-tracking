import { ChevronRight, MapPin, MapPinOff, Wallet } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import ShiftNotes from "@/components/shift-notes";
import { Text } from "@/components/ui/font-text";
import type { ShiftDetailEmployerType } from "@/features/shift-detail-employer/shift-detail-employer.type";
import { formatVnd } from "@/features/shift-payment/vietqr";
import DateServices, { formatDate } from "@/services/date.service";

/** Intl writes Vietnamese weekdays in lower case ("thứ hai, 6/10"). */
const capitalize = (text: string) =>
	text.charAt(0).toUpperCase() + text.slice(1);

/**
 * One line saying which shift this is, above the worker list — the list is
 * what this screen is for.
 *
 * The rest of the shift — its pay, head count, lock time, approval, and
 * cancelling it — lives on the shift's own page, which "Chi tiết ca" opens.
 * Pay-outs keep a shortcut here: it is the one thing an employer comes back to
 * this screen for once the shift is over.
 */
export default function ShiftDetailHero({
	shift,
	onOpenDetails,
	onOpenPayments,
}: {
	shift: ShiftDetailEmployerType;
	onOpenDetails: () => void;
	/** Absent until the shift is finished: the wallet button is left out. */
	onOpenPayments?: () => void;
}) {
	const { t, i18n } = useTranslation();
	const locale = i18n.language === "en" ? "en" : "vi";
	const day = capitalize(
		formatDate({
			date: shift.startTime,
			locale,
			formatOptions: { weekday: "short", day: "2-digit", month: "2-digit" },
		}),
	);
	const hours = `${DateServices.format({ date: shift.startTime, template: "time" })} – ${DateServices.format({ date: shift.endTime, template: "time" })}`;

	return (
		<View style={styles.bar}>
			<TouchableOpacity
				style={styles.summary}
				onPress={onOpenDetails}
				activeOpacity={0.7}
				accessibilityRole="button"
				accessibilityLabel={t("screens.shiftDetailHero.openDetails")}
			>
				<Text style={styles.when} numberOfLines={1}>
					{day} · {hours}
				</Text>
				{shift.paymentAmount != null && (
					<Text style={styles.pay} numberOfLines={1}>
						{shift.maxPaymentAmount != null && shift.maxPaymentAmount > shift.paymentAmount
							? `${formatVnd(shift.paymentAmount)} – ${formatVnd(shift.maxPaymentAmount)}`
							: formatVnd(shift.paymentAmount)}
					</Text>
				)}
				{(!shift.place || (shift.jobPlaces?.length ?? 0) > 1) && (
					<View style={styles.placeRow}>
						{shift.place ? (
							<MapPin size={12} color="#64748b" />
						) : (
							<MapPinOff size={12} color="#d97706" />
						)}
						<Text
							style={[
								styles.placeText,
								!shift.place && { color: "#d97706", fontWeight: "600" },
							]}
							numberOfLines={1}
						>
							{shift.place?.name ||
								shift.place?.address ||
								t("view:jobShiftListEmployer.unassignedPlace", {
									defaultValue: "Chưa gắn địa điểm",
								})}
						</Text>
					</View>
				)}
				<ShiftNotes
					notes={shift.notes}
					numberOfLines={2}
					textStyle={styles.notes}
				/>
			</TouchableOpacity>

			{!!onOpenPayments && (
				<TouchableOpacity
					style={styles.iconBtn}
					onPress={onOpenPayments}
					activeOpacity={0.7}
					accessibilityRole="button"
					accessibilityLabel={t("screens.shiftDetailHero.payments")}
				>
					<Wallet size={16} color="#15803d" />
				</TouchableOpacity>
			)}
			<TouchableOpacity
				style={styles.detailsBtn}
				onPress={onOpenDetails}
				activeOpacity={0.7}
				accessibilityRole="button"
			>
				<Text style={styles.detailsText}>
					{t("screens.shiftDetailHero.openDetails")}
				</Text>
				<ChevronRight size={14} color="#2563eb" />
			</TouchableOpacity>
		</View>
	);
}

const styles = StyleSheet.create({
	bar: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 10,
		paddingHorizontal: 12,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: "#e2e8f0",
		backgroundColor: "#ffffff",
	},
	summary: { flex: 1, gap: 1 },
	when: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
	pay: { fontSize: 13, fontWeight: "600", color: "#16a34a" },
	placeRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
	placeText: { fontSize: 12, color: "#64748b", flex: 1 },
	notes: { fontSize: 12, lineHeight: 17, color: "#64748b" },
	iconBtn: {
		width: 32,
		height: 32,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#f0fdf4",
	},
	detailsBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 2,
		paddingLeft: 10,
		paddingRight: 6,
		height: 32,
		borderRadius: 8,
		backgroundColor: "#eff6ff",
	},
	detailsText: { fontSize: 12, fontWeight: "600", color: "#2563eb" },
});
