import { router } from "expo-router";
import {
	MapPin,
	Plus,
	Trash2,
	UsersRound,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import { shadow } from "@/common/styles/shadow";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

export default function HomeEmployerHeader({
	showDeleted,
	onToggleDeleted,
}: {
	/** The list below is the bin, not the live jobs. */
	showDeleted: boolean;
	onToggleDeleted: () => void;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<View surface="transparent" style={styles.wrapper}>
			<View surface="transparent" style={styles.toolbar}>
				{/* Themed, not the hardcoded blue this used to be: #2563eb is neither
            of the palette's primaries, so the app's main action was a different
            blue from every other primary button — and it stayed that blue in
            dark mode, where primary lightens. */}
				<TouchableOpacity
					onPress={() => router.push("/employer/jobs/new")}
					style={[
						styles.createBtn,
						{
							backgroundColor: colors.primary,
							...shadow({
								color: colors.primary,
								offsetX: 0,
								offsetY: 4,
								opacity: 0.3,
								blur: 8,
								elevation: 4,
							}),
						},
					]}
					activeOpacity={0.8}
				>
					<Plus size={18} color="#ffffff" />
					<Text style={styles.createBtnLabel}>
						{t("screens.employerPostJob.employerJobPage.createNewJob")}
					</Text>
				</TouchableOpacity>

				{/* Icon only: more labels would overflow the row on a narrow screen. */}
				{/* Swaps the list below between the live jobs and the deleted ones;
            filled while the deleted ones are showing, so it reads as on. */}
				<Button
					onPress={onToggleDeleted}
					variant="outline"
					size="icon"
					accessibilityLabel={t(
						showDeleted
							? "screens.employerPostJob.deletedJobs.hide"
							: "screens.employerPostJob.deletedJobs.show",
					)}
					accessibilityState={{ selected: showDeleted }}
					style={[
						styles.linkBtnFirst,
						showDeleted && {
							backgroundColor: colors.danger + "1A",
							borderColor: colors.danger,
						},
					]}
					icon={
						<Trash2
							size={18}
							color={showDeleted ? colors.danger : colors.textMuted}
						/>
					}
				/>
				<Button
					onPress={() => router.push("/employer/places")}
					variant="outline"
					size="icon"
					accessibilityLabel={t("screens.places.title")}
					style={styles.linkBtn}
					icon={<MapPin size={18} color={colors.primary} />}
				/>
				<Button
					onPress={() => router.push("/employer/groups")}
					variant="outline"
					size="icon"
					accessibilityLabel={t("screens.groups.title")}
					style={styles.linkBtn}
					icon={<UsersRound size={18} color={colors.primary} />}
				/>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	wrapper: { gap: 12 },
	toolbar: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	createBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		alignSelf: "flex-start",
		// Colour comes from the theme at the call site — see the comment there.
		paddingHorizontal: 16,
		paddingVertical: 10,
		borderRadius: 10,
	},
	createBtnLabel: {
		fontSize: 14,
		fontWeight: "600",
		color: "#ffffff",
	},
	linkBtn: {
		width: 40,
		height: 40,
		borderRadius: 10,
	},
	linkBtnFirst: {
		marginLeft: "auto", // keeps the create button flush left
		width: 40,
		height: 40,
		borderRadius: 10,
	},
});
