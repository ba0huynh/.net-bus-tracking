import { FlashList } from "@shopify/flash-list";
import { Stack } from "expo-router";
import { RefreshControl, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import WorkerCard from "@/components/employer/JobWorkers/WorkerCard";
import {
	HeaderWorkerSearch,
	WorkerListEmpty,
	WorkerSeparator,
} from "@/components/employer/JobWorkers/WorkerListParts";
import MascotLoading from "@/components/mascot/mascot-loading";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useJobWorkerPendingView from "./job-worker-pending-view.hook";
export default function JobWorkerPendingView() {
	const { t } = useTranslate("screens.jobWorkers.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		pendingWorkers,
		isLoading,
		isRefreshing,
		handleRefresh,
		searchText,
		setSearchText,
		openWorker,
	} = useJobWorkerPendingView();

	return (
		<View style={styles.container}>
			{/* The search in the header beside the back arrow, rather than a row
                of the page. */}
			<Stack.Screen
				options={{
					headerTitleAlign: "left",
					headerTitle: () => (
						<HeaderWorkerSearch
							value={searchText}
							onChangeText={setSearchText}
						/>
					),
				}}
			/>
			{/* iOS gets the stack header from the jobs layout; Android clears
                the status bar here. */}
			<View
				surface="transparent"
				style={[styles.header, { paddingTop: 16 + (isIOS ? 0 : insets.top) }]}
			>
				<Text variant="subheading" style={styles.title}>
					{t("pendingTitle")}
				</Text>
				<Text variant="muted" style={styles.subtitle}>
					{t("pendingDescription")}
				</Text>
			</View>

			{isLoading ? (
				<View surface="transparent" style={styles.center}>
					<MascotLoading />
				</View>
			) : (
				<FlashList
					data={pendingWorkers}
					keyExtractor={(w) => w.id}
					renderItem={({ item }) => (
						<WorkerCard worker={item} onPress={() => openWorker(item)} />
					)}
					contentContainerStyle={{
						...styles.list,
						paddingBottom: insets.bottom + 16,
					}}
					ItemSeparatorComponent={WorkerSeparator}
					// Keeps the pull gesture reachable when the list is short or empty
					alwaysBounceVertical
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={handleRefresh}
							tintColor={colors.primary}
							colors={[colors.primary]}
						/>
					}
					ListEmptyComponent={<WorkerListEmpty text={t("noPendingWorkers")} />}
				/>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	header: { paddingHorizontal: 16, paddingBottom: 16, gap: 4 },
	title: { fontSize: 18 },
	subtitle: { fontSize: 13, marginBottom: 8 },
	list: { paddingHorizontal: 16 },
	listFooter: { marginVertical: 16 },
	center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
