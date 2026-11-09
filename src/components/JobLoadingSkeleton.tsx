import { StyleSheet, View } from "react-native";
import { Skeleton } from "./ui/skeloton";

const JobLoadingSkeleton = () => {
	return (
		<View style={styles.container}>
			{/* Header Image Skeleton */}
			<Skeleton width="100%" height={200} style={styles.imageBox} />

			<View style={styles.content}>
				{/* Title Skeleton */}
				<Skeleton width="80%" height={28} style={styles.titleBox} />

				{/* Employer Info Skeleton */}
				<View style={styles.employerRow}>
					<Skeleton width={48} height={48} style={styles.avatar} />
					<View style={styles.employerInfo}>
						<Skeleton width="60%" height={18} style={{ marginBottom: 6 }} />
						<Skeleton width="40%" height={14} />
					</View>
				</View>

				{/* Contact Skeleton */}
				<Skeleton width="45%" height={20} style={{ marginBottom: 16 }} />

				{/* Description Skeleton */}
				<View style={styles.section}>
					<Skeleton width="30%" height={20} style={{ marginBottom: 12 }} />
					<Skeleton width="100%" height={14} style={{ marginBottom: 8 }} />
					<Skeleton width="95%" height={14} style={{ marginBottom: 8 }} />
					<Skeleton width="88%" height={14} />
				</View>

				{/* Location Skeleton */}
				<View style={styles.section}>
					<Skeleton width="25%" height={20} style={{ marginBottom: 12 }} />
					<Skeleton width="70%" height={16} />
				</View>

				{/* Shifts Skeleton */}
				<View style={styles.section}>
					<Skeleton width="35%" height={20} style={{ marginBottom: 12 }} />
					{[1, 2].map((i) => (
						<View key={i} style={styles.shiftCard}>
							<View style={styles.shiftRow}>
								<Skeleton width="40%" height={16} />
								<Skeleton width="25%" height={16} />
							</View>
							<View style={[styles.shiftRow, { marginTop: 8 }]}>
								<Skeleton width="30%" height={14} />
								<Skeleton width="35%" height={14} />
							</View>
						</View>
					))}
				</View>
			</View>
		</View>
	);
};

export default JobLoadingSkeleton;

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: "#fff",
	},

	imageBox: {
		borderRadius: 0,
	},
	content: {
		padding: 16,
	},
	titleBox: {
		marginBottom: 16,
		height: 32,
		borderRadius: 6,
	},
	employerRow: {
		flexDirection: "row",
		alignItems: "center",
		marginBottom: 20,
	},
	avatar: {
		borderRadius: 24,
		marginRight: 12,
	},
	employerInfo: {
		flex: 1,
	},
	section: {
		marginTop: 24,
	},
	shiftCard: {
		backgroundColor: "#F8F9FA",
		padding: 16,
		borderRadius: 12,
		marginBottom: 12,
	},
	shiftRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
	},
});
