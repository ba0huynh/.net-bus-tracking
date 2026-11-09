import { Link } from "expo-router";
import { Clock } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";
import type { JobSearchType } from "../search.type";
import JobSearchShiftsModal from "./JobSearchShift";

const ActionButtons = ({
	job,
	onOpenShifts,
}: {
	job: JobSearchType;
	onOpenShifts?: () => void;
}) => {
	const [localShowShiftsModal, setLocalShowShiftsModal] = useState(false);
	const { colors } = useTheme();
	// Not i18next's bare `t`: that reads once with no subscription, so a card
	// rendered before the async i18n init settles keeps showing the raw key, and
	// never follows a language change either.
	const { t } = useTranslation();
	const { isDesktop } = useResponsive();

	return (
		<View style={styles.actionButtons}>
			<TouchableOpacity
				style={[styles.shiftsButton, !isDesktop && styles.buttonMobile]}
				onPress={onOpenShifts ?? (() => setLocalShowShiftsModal(true))}
			>
				<Clock size={isDesktop ? 16 : 14} color={colors.textMuted} />
				<Text
					style={[
						styles.shiftsButtonText,
						!isDesktop && styles.buttonTextMobile,
					]}
				>
					{t("jobCard.shiftsButton")}
				</Text>
			</TouchableOpacity>

			<Link href={`/job/${job.id}`} asChild style={styles.detailsButton}>
				<TouchableOpacity
					style={StyleSheet.flatten([
						styles.detailsButtonInner,
						!isDesktop && styles.buttonMobile,
					])}
				>
					<Text
						style={[
							styles.detailsButtonText,
							!isDesktop && styles.buttonTextMobile,
						]}
					>
						{t("jobCard.moreDetails")}
					</Text>
				</TouchableOpacity>
			</Link>
			{!onOpenShifts && localShowShiftsModal && (
				<JobSearchShiftsModal
					visible={localShowShiftsModal}
					onClose={() => setLocalShowShiftsModal(false)}
					job={job}
				/>
			)}
		</View>
	);
};

export default ActionButtons;

const styles = StyleSheet.create({
	buttonMobile: {
		paddingVertical: 8,
	},
	buttonTextMobile: {
		fontSize: 13,
	},
	actionButtons: {
		flexDirection: "row",
		gap: 12,
		marginTop: 8,
	},
	shiftsButton: {
		flex: 1,
		backgroundColor: "rgba(59,130,246,0.12)",
		flexDirection: "row",
		justifyContent: "center",
		alignItems: "center",
		gap: 8,
		paddingVertical: 12,
		borderRadius: 8,
	},
	shiftsButtonText: {
		fontSize: 14,
		fontWeight: "600",
	},
	detailsButton: {
		flex: 2,
	},
	detailsButtonInner: {
		backgroundColor: "#2563EB",
		paddingVertical: 12,
		borderRadius: 8,
		alignItems: "center",
	},
	detailsButtonText: {
		fontSize: 14,
		fontWeight: "600",
		color: "#fff",
	},
});
