import {
	Banknote,
	ExternalLink,
	IdCard,
	MapPin,
	Plus,
} from "lucide-react-native";
import { Link } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ViewInstance } from "react-native";
import { StyleSheet, TouchableOpacity } from "react-native";
import { openInMaps, placeCoordinates } from "@/common/functions/open-in-maps";
import ImageGallery from "@/components/ImageGallery";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";
import NumberService from "@/services/Number";
import DescriptionPreview from "@/components/description-preview";
import Text from "../../../components/ui/text";
import View from "../../../components/ui/view";
import type { JobSearchType } from "../search.type";
import ActionButtons from "./ActionButtons";
import ActionPopover from "./ActionPopover";
import AvailableShift from "./AvailableShift";
import EmployerInfoSection from "./EmployerInfoSection";
import JobPlacesModal from "./JobPlacesModal";
import JobSearchShiftsModal from "./JobSearchShift";

// Deep enough to read against their own tint — the label used to inherit the
// card's text colour, which sat oddly on a coloured pill.
const REQUIREMENT_INFO = "#0369A1";

interface JobSearchCardProps {
	job: JobSearchType;
	compact?: boolean;
}

function JobSearchCardInner({ job, compact = false }: JobSearchCardProps) {
	const { isDesktop } = useResponsive();
	const { t } = useTranslation();
	const { colors } = useTheme();
	const cardRef = useRef<ViewInstance>(null);

	const [isCapturing, setIsCapturing] = useState(false);
	const [showAllPlaces, setShowAllPlaces] = useState(false);
	const [descExpanded, setDescExpanded] = useState(false);
	const [descOverflowing, setDescOverflowing] = useState(false);
	const [showShiftsModal, setShowShiftsModal] = useState(false);
	const { minimumPayment: minPayment, maximumPayment: maxPayment } = job;

	const paymentText = (): string => {
		if (minPayment && maxPayment && minPayment !== maxPayment)
			return `${NumberService.formatNumberToVND(minPayment)} - ${NumberService.formatNumberToVND(maxPayment)}`;
		if (minPayment && maxPayment && minPayment === maxPayment)
			return `${NumberService.formatNumberToVND(minPayment)}`;
		return t("jobCard.contact");
	};

	return (
		<View
			ref={cardRef}
			style={[
				styles.card,
				{
					borderBottomColor: colors.border,
					borderBottomWidth:  1,
				},
			]}
			collapsable={false}
		>
			{/* ── Action Popover ── */}
			<ActionPopover
				isCapturing={isCapturing}
				setIsCapturing={setIsCapturing}
				cardRef={cardRef}
				job={job}
			/>

			{/* ── Employer Info ── */}
			<EmployerInfoSection
				cardRef={cardRef}
				job={job}
				isCapturing={isCapturing}
				setIsCapturing={setIsCapturing}
			/>
			{/* ── Payment Info ── */}
			<View style={styles.paymentSection}>
				<View style={styles.paymentInfo}>
					<Banknote size={16} color="#10B981" />
					<Text style={styles.paymentText}>{paymentText()}</Text>
				</View>
			</View>
			{job.requiresIdVisibilityConsent && (
				<View style={styles.requirementRow}>
					<View style={[styles.requirementBadge, styles.requirementBadgeInfo]}>
						<IdCard size={12} color={REQUIREMENT_INFO} />
						<Text
							style={[
								styles.requirementBadgeText,
								{ color: REQUIREMENT_INFO },
							]}
						>
							{t("jobCard.requirement.idConsent")}
						</Text>
					</View>
				</View>
			)}

			{/* ── Job Title ── */}
			{job.title && (
				<Link href={`/job/${job.id}`} asChild>
					<TouchableOpacity activeOpacity={0.7}>
						<Text
							style={[styles.jobTitle, !isDesktop && styles.jobTitleMobile]}
							numberOfLines={2}
						>
							{job.title}
						</Text>
					</TouchableOpacity>
				</Link>
			)}

			{/* ── Description ── */}
			{job.description && (
				<View style={styles.descriptionSection}>
					<DescriptionPreview
						html={job.description}
						lines={3}
						fadeColor={colors.background}
						expanded={descExpanded}
						onOverflowChange={setDescOverflowing}
					/>
					{/* Once opened it stays open: no button to close it again. */}
					{descOverflowing && !descExpanded && (
						<TouchableOpacity onPress={() => setDescExpanded(true)} hitSlop={8}>
							<Text
								style={[styles.descriptionToggle, { color: colors.primary }]}
							>
								{`... ${t("jobCard.seeMore")}`}
							</Text>
						</TouchableOpacity>
					)}
				</View>
			)}

			{/* ── Location ── */}
			{(() => {
				const places = (
					Array.isArray(job.place)
						? job.place
						: (job.places ?? (job.place ? [job.place] : []))
				)
					.filter((p) => p && (p.name || p.address))
					.sort((a, b) => (b.name?.trim() ? 1 : 0) - (a.name?.trim() ? 1 : 0));
				if (places.length === 0) return null;
				const [firstPlace] = places;
				if (!firstPlace) return null;
				const primaryLabel = firstPlace.name?.trim() || firstPlace.address;
				const hasMultiple = places.length > 1;
				return (
					<>
						<View surface="transparent" style={styles.locationRow}>
							<TouchableOpacity
								activeOpacity={hasMultiple ? 0.7 : 1}
								disabled={!hasMultiple}
								onPress={() => setShowAllPlaces(true)}
								style={styles.locationLabel}
							>
								<MapPin size={16} color="#9CA3AF" />
								<Text
									style={[styles.locationName, { flexShrink: 1 }]}
									numberOfLines={1}
								>
									{primaryLabel}
								</Text>
								{hasMultiple && (
									<View
										surface="transparent"
										style={[
											styles.morePlacesBadge,
											{
											backgroundColor: `${colors.primary}18`,
											borderColor: `${colors.primary}35`,
											},
										]}
									>
										<Plus size={10} color={colors.primary} />
										<Text
											style={[styles.morePlacesText, { color: colors.primary }]}
										>
											{places.length - 1}
										</Text>
									</View>
								)}
							</TouchableOpacity>
							{/* One place: straight to the map. Several: the list has a button
							    for each. */}
							{!hasMultiple && (
								<TouchableOpacity
									activeOpacity={0.7}
									onPress={() => openInMaps(firstPlace)}
									hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
									accessibilityRole="link"
									accessibilityLabel={t("jobCard.openInMaps", {
										defaultValue: "Mở trên bản đồ",
									})}
									style={[
										styles.mapButton,
									{ backgroundColor: `${colors.primary}12` },
									]}
								>
									<ExternalLink size={15} color={colors.primary} />
								</TouchableOpacity>
							)}
						</View>
						{showAllPlaces && (
							<JobPlacesModal
								visible={showAllPlaces}
								onClose={() => setShowAllPlaces(false)}
								places={places.map((place) => ({
									...place,
									location: placeCoordinates(place),
								}))}
							/>
						)}
					</>
				);
			})()}

			{/* ── Image Gallery (skip in compact list for faster render) ── */}
			{!compact && <ImageGallery images={job.images} />}

			{/* ── 7-day availability ── */}
			<AvailableShift
				job={job}
				onPress={() => setShowShiftsModal(true)}
			/>

			{/* ── Action Buttons ── */}
			<ActionButtons
				job={job}
				onOpenShifts={() => setShowShiftsModal(true)}
			/>

			{showShiftsModal && (
				<JobSearchShiftsModal
					visible={showShiftsModal}
					onClose={() => setShowShiftsModal(false)}
					job={job}
				/>
			)}
		</View>
	);
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
	card: {
		padding: 20,
		borderBottomWidth: 1,
		position: "relative",
	},

	paymentSection: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginBottom: 8,
	},
	paymentInfo: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	paymentText: {
		fontSize: 16,
		fontWeight: "700",
	},
	requirementRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 6,
		marginBottom: 8,
	},
	requirementBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 999,
	},
	requirementBadgeInfo: {
		backgroundColor: "rgba(14,165,233,0.15)",
	},
	requirementBadgeText: {
		fontSize: 11,
		fontWeight: "600",
	},
	jobTitle: {
		fontSize: 18,
		fontWeight: "700",
		marginBottom: 8,
	},
	jobTitleMobile: {
		fontSize: 16,
		lineHeight: 22,
	},
	descriptionSection: {
		marginBottom: 8,
	},
	descriptionToggle: {
		fontSize: 14,
		fontWeight: "600",
		marginTop: 2,
	},
	locationRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginBottom: 4,
	},
	locationLabel: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		flexShrink: 1,
	},
	mapButton: {
		width: 28,
		height: 28,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
	},
	locationName: {
		fontSize: 14,
		fontWeight: "500",
	},
	morePlacesBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 2,
		paddingHorizontal: 6,
		paddingVertical: 2,
		borderRadius: 999,
		borderWidth: 1,
	},
	morePlacesText: {
		fontSize: 11,
		fontWeight: "700",
	},
	placesDropdown: {
		marginLeft: 24,
		marginBottom: 12,
		borderWidth: 1,
		borderRadius: 10,
		overflow: "hidden",
	},
	placeDropdownItem: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 10,
		paddingVertical: 8,
	},
});

const JobSearchCard = JobSearchCardInner;
export default JobSearchCard;
