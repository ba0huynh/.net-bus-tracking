import { FlashList } from "@shopify/flash-list";
import { Link } from "expo-router";
import { Briefcase, Calendar, Hash } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { shadow } from "@/common/styles/shadow";
import LoadingScreen from "@/components/screens/Loading";
import { Text } from "@/components/ui/font-text";
import RenderHTML from "@/components/ui/RenderHTML";
import { useProfile, useWorkedJobs } from "@/features/profile/profile.query";
import DateServices from "@/services/date.service";

const PastJobWork = ({ username }: { username: string }) => {
	const { t } = useTranslation();
	const { data: user } = useProfile(username);
	const { data: jobs } = useWorkedJobs(user?.id);

	if (!user) return null;
	if (!jobs) return <LoadingScreen />;

	if (jobs.length === 0) {
		return (
			<View style={styles.empty}>
				<View style={styles.emptyIcon}>
					<Briefcase size={32} color="#94a3b8" />
				</View>
				<Text style={styles.emptyTitle}>
					{t("screens.userProfile.pastJobWork.emptyTitle")}
				</Text>
				<Text style={styles.emptyDesc}>
					{t("screens.userProfile.pastJobWork.emptyDesc")}
				</Text>
			</View>
		);
	}

	return (
		<FlashList
			data={jobs}
			keyExtractor={(item) => item.id}
			contentContainerStyle={styles.list}
			ItemSeparatorComponent={() => <View style={styles.separator} />}
			renderItem={({ item }) => (
				<Link href={`/job/${item.id}`}>
					<View style={styles.card}>
						{/* Left accent */}
						<View style={styles.accent} />

						<View style={styles.cardBody}>
							{/* Title */}
							{item.title?.trim() && (
								<Text style={styles.jobTitle} numberOfLines={1}>
									{item.title}
								</Text>
							)}

							{/* Description */}
							{item.description?.trim() ? (
								<RenderHTML html={item.description} numberOfLines={2} />
							) : null}

							{/* Meta row */}
							<View style={styles.metaRow}>
								<View style={styles.metaChip}>
									<Calendar size={11} color="#6366f1" />
									<Text style={styles.metaText}>
										{DateServices.format({
											date: item.lastShift,
											template: "date",
										})}
									</Text>
								</View>
								<View style={styles.metaChip}>
									<Hash size={11} color="#6366f1" />
									<Text style={styles.metaText}>
										{t("screens.userProfile.pastJobWork.shift", {
											count: item.shiftsWorked,
										})}
									</Text>
								</View>
							</View>
						</View>
					</View>
				</Link>
			)}
		/>
	);
};

export default PastJobWork;

const styles = StyleSheet.create({
	list: {
		paddingHorizontal: 16,
		paddingVertical: 12,
		paddingBottom: 32,
	},
	separator: {
		height: 10,
	},

	// Card
	card: {
		flexDirection: "row",
		backgroundColor: "#ffffff",
		borderRadius: 12,
		overflow: "hidden",
		borderWidth: 1,
		borderColor: "#e5e7eb",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.05,
			blur: 4,
			elevation: 1,
		}),
	},
	accent: {
		width: 4,
		backgroundColor: "#6366f1",
	},
	cardBody: {
		flex: 1,
		paddingHorizontal: 14,
		paddingVertical: 12,
		gap: 5,
	},
	jobTitle: {
		fontSize: 15,
		fontWeight: "700",
		color: "#111827",
		letterSpacing: -0.2,
	},
	jobDesc: {
		fontSize: 12,
		color: "#6b7280",
		lineHeight: 17,
	},

	// Meta
	metaRow: {
		flexDirection: "row",
		gap: 8,
		marginTop: 2,
	},
	metaChip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		backgroundColor: "#eef2ff",
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 20,
	},
	metaText: {
		fontSize: 11,
		fontWeight: "600",
		color: "#6366f1",
	},

	// Empty
	empty: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 40,
		gap: 10,
		paddingVertical: 60,
	},
	emptyIcon: {
		width: 64,
		height: 64,
		borderRadius: 32,
		backgroundColor: "#f1f5f9",
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 4,
	},
	emptyTitle: {
		fontSize: 16,
		fontWeight: "700",
		color: "#374151",
	},
	emptyDesc: {
		fontSize: 13,
		color: "#9ca3af",
		textAlign: "center",
		lineHeight: 18,
	},
});
