import { FlashList } from "@shopify/flash-list";
import { Plus, Tag, Trash2 } from "lucide-react-native";
import {
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MascotLoading from "@/components/mascot/mascot-loading";
import { ConfirmModal } from "@/components/modals/Confirm";
import EmptyState from "@/components/screens/Empty";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useJobWorkerFieldListView from "./job-worker-field-list-view.hook";
export default function JobWorkerFieldListView() {
	const { t } = useTranslate("view:workerFields.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		fields,
		isLoading,
		isRefreshing,
		handleRefresh,
		deletingId,
		confirmTarget,
		setConfirmId,
		handleDelete,
		linkedQuestions,
		openCreate,
		openRename,
	} = useJobWorkerFieldListView();

	const contentPadding = {
		paddingTop: 8,
		paddingBottom: insets.bottom + 16,
	};

	return (
		<View style={styles.container}>
			{/* iOS gets the stack header from the jobs layout. */}
			<View
				surface="transparent"
				style={[styles.header, { paddingTop: 16 + (isIOS ? 0 : insets.top) }]}
			>
				<View surface="transparent" style={styles.headerText}>
					<Text variant="subheading" style={styles.title}>
						{t("title")}
					</Text>
					<Text variant="muted" style={styles.description}>
						{t("description")}
					</Text>
				</View>
				<Button
					onPress={openCreate}
					size="sm"
					icon={<Plus size={16} color={colors.background} />}
					label={t("add")}
				/>
			</View>

			{/* Worth saying plainly: an employer typing a private note into one
                of these has no consent flow behind it. */}
			<View
				surface="transparent"
				style={[styles.notice, { backgroundColor: colors.primary + "12" }]}
			>
				<Text style={[styles.noticeText, { color: colors.primary }]}>
					{t("privateNotice")}
				</Text>
			</View>

			{isLoading ? (
				<View surface="transparent" style={styles.center}>
					<MascotLoading />
				</View>
			) : fields.length === 0 ? (
				// A ScrollView so the refresh gesture still has something to
				// pull against when the list is empty.
				<ScrollView
					contentContainerStyle={[styles.emptyContent, contentPadding]}
					alwaysBounceVertical
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={handleRefresh}
							tintColor={colors.primary}
							colors={[colors.primary]}
						/>
					}
				>
					<EmptyState
						title={t("emptyTitle")}
						description={t("emptyDescription")}
						actionLabel={t("add")}
						onAction={openCreate}
					/>
				</ScrollView>
			) : (
				<FlashList
					data={fields}
					keyExtractor={(item) => item.id}
					contentContainerStyle={{
						...styles.list,
						...contentPadding,
					}}
					ItemSeparatorComponent={Separator}
					alwaysBounceVertical
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={handleRefresh}
							tintColor={colors.primary}
							colors={[colors.primary]}
						/>
					}
					renderItem={({ item }) => (
						<View
							surface="surface"
							style={[styles.row, { borderColor: colors.border }]}
						>
							<TouchableOpacity
								onPress={() => openRename(item.id)}
								activeOpacity={0.7}
								accessibilityRole="button"
								style={styles.rowMain}
							>
								<View
									surface="transparent"
									style={[
										styles.rowIcon,
										{ backgroundColor: colors.primarySubtle },
									]}
								>
									<Tag size={16} color={colors.primary} />
								</View>
								{/* Names are free text with no length limit —
                                    the employer can paste a paragraph. */}
								<Text style={styles.rowName} numberOfLines={2}>
									{item.name}
								</Text>
							</TouchableOpacity>

							<Button
								onPress={() => setConfirmId(item.id)}
								variant="outline"
								size="icon"
								loading={deletingId === item.id}
								accessibilityLabel={t("delete")}
								style={[styles.deleteBtn, { borderColor: colors.danger }]}
								icon={<Trash2 size={16} color={colors.danger} />}
							/>
						</View>
					)}
				/>
			)}

			{/* The cascade is the part worth confirming: the definition takes
                every worker's value with it. */}
			<ConfirmModal
				visible={!!confirmTarget}
				variant="destructive"
				title={t("deleteTitle")}
				description={
					linkedQuestions.length > 0
						? t("deleteLinkedDescription", {
								name: confirmTarget?.name ?? "",
								questions: linkedQuestions
									.map((q) => `"${q || t("untitledQuestion")}"`)
									.join(", "),
							})
						: t("deleteDescription", { name: confirmTarget?.name ?? "" })
				}
				confirmLabel={t("delete")}
				cancelLabel={t("common:cancel")}
				onConfirm={handleDelete}
				onCancel={() => setConfirmId(null)}
			/>
		</View>
	);
}

function Separator() {
	return <View surface="transparent" style={{ height: 10 }} />;
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	header: {
		flexDirection: "row",
		alignItems: "flex-end",
		gap: 12,
		paddingHorizontal: 16,
		paddingBottom: 12,
	},
	headerText: { flex: 1, gap: 2 },
	title: { fontSize: 18 },
	description: { fontSize: 13 },

	notice: {
		marginHorizontal: 16,
		marginBottom: 12,
		paddingHorizontal: 12,
		paddingVertical: 8,
		borderRadius: 8,
	},
	noticeText: { fontSize: 12, lineHeight: 16, fontWeight: "500" },

	center: { flex: 1, alignItems: "center", justifyContent: "center" },
	list: { paddingHorizontal: 16 },
	emptyContent: { flexGrow: 1, paddingHorizontal: 16 },

	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderWidth: StyleSheet.hairlineWidth,
		borderRadius: 12,
		paddingHorizontal: 12,
		paddingVertical: 10,
	},
	rowMain: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
	},
	rowIcon: {
		width: 34,
		height: 34,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	rowName: { flex: 1, fontSize: 15, fontWeight: "500" },
	deleteBtn: { width: 34, height: 34, borderRadius: 8 },
});
