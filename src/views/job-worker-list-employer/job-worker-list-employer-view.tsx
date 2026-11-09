import { FlashList } from "@shopify/flash-list";
import { router, Stack, useNavigation } from "expo-router";
import { ChevronLeft, EyeOff, Settings2, UserPlus } from "lucide-react-native";
import { Platform, Pressable, RefreshControl, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import WorkerCard from "@/components/employer/JobWorkers/WorkerCard";
import {
	WorkerListEmpty,
	WorkerSearchInput,
	WorkerSeparator,
} from "@/components/employer/JobWorkers/WorkerListParts";
import MascotLoading from "@/components/mascot/mascot-loading";
import { Button } from "@/components/ui/button";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useJobWorkerListEmployerView from "./job-worker-list-employer-view.hook";
export default function JobWorkerListEmployerView() {
	const navigation = useNavigation();
	const { t: tCommon } = useTranslate("common.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		jobId,
		from,
		joinedWorkers,
		hasPending,
		isLoading,
		isRefreshing,
		handleRefresh,
		searchText,
		setSearchText,
		openWorker,
		openPending,
		openWorkerFields,
	} = useJobWorkerListEmployerView();

	const handleBack = () => {
		const navState = navigation.getState();
		const prevRoute =
			navState?.routes && navState.index > 0
				? navState.routes[navState.index - 1]
				: undefined;

		const parentNavState = navigation.getParent()?.getState();
		const prevParentRoute =
			parentNavState?.routes && parentNavState.index > 0
				? parentNavState.routes[parentNavState.index - 1]
				: undefined;

		const isPreviousJobDetail =
			from === "job_detail" ||
			prevRoute?.name === "[id]/index";

		const isPreviousJobCard =
			from === "job_card" ||
			from === "home" ||
			prevParentRoute?.name === "(tabs)";

		if (isPreviousJobDetail) {
			if (prevRoute?.name === "[id]/index" && router.canGoBack()) {
				router.back();
			} else {
				router.replace(`/employer/jobs/${jobId}`);
			}
		} else if (isPreviousJobCard) {
			router.replace("/employer");
		} else {
			// If there is no route of the 2 then default to be home employer view
			router.replace("/employer");
		}
	};

	return (
		<View style={styles.container}>
			<Stack.Screen
				options={{
					headerTitle: "",
					headerLeft: () => (
						<Pressable
							onPress={handleBack}
							hitSlop={{ top: 15, bottom: 15, left: 15, right: 150 }}
							accessibilityRole="button"
							accessibilityLabel={tCommon("back", { defaultValue: "Quay lại" })}
							style={Platform.OS === "web" ? { paddingHorizontal: 12 } : undefined}
						>
							<ChevronLeft color={colors.primary} />
						</Pressable>
					),
				}}
			/>
			{/* Search & actions. iOS gets the stack header from the jobs
                layout; on Android the toolbar clears the status bar itself. */}
			<View
				surface="transparent"
				style={[styles.toolbar, { paddingTop: 16 + (isIOS ? 0 : insets.top) }]}
			>
				<View surface="transparent" style={styles.toolbarSearch}>
					<WorkerSearchInput value={searchText} onChangeText={setSearchText} />
				</View>

				{/* A page, not a modal: deciding on an applicant means opening
                    their profile, which a modal would have floated over. */}
				<Button
					onPress={openPending}
					variant="outline"
					size="icon"
					style={styles.toolbarBtn}
					icon={<UserPlus size={18} color={colors.primary} />}
				>
					{hasPending && (
						<View
							surface="transparent"
							style={[styles.redDot, { backgroundColor: colors.danger }]}
						/>
					)}
				</Button>

				{/* Everyone who dropped out of this job's pending queue —
                    scoped with ?jobId so it answers for this job only. */}
				<Button
					onPress={() =>
						router.push({
							pathname: "/employer/hidden-workers",
							params: { jobId },
						})
					}
					variant="outline"
					size="icon"
					style={styles.toolbarBtn}
					icon={<EyeOff size={18} color={colors.textMuted} />}
				/>

				{/* The field editor is a page now, alongside the job's other
                    manage screens. */}
				<Button
					onPress={openWorkerFields}
					variant="outline"
					size="icon"
					style={styles.toolbarBtn}
					icon={<Settings2 size={18} color={colors.primary} />}
				/>
			</View>

			{/* Joined workers */}
			{isLoading ? (
				<View surface="transparent" style={styles.center}>
					<MascotLoading />
				</View>
			) : (
				<FlashList
					data={joinedWorkers}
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
					ListEmptyComponent={<WorkerListEmpty />}
				/>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	toolbar: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 16,
		paddingBottom: 16,
	},
	toolbarSearch: { flex: 1 },
	toolbarBtn: {
		width: 44,
		height: 44,
	},
	redDot: {
		position: "absolute",
		top: 6,
		right: 6,
		width: 8,
		height: 8,
		borderRadius: 4,
	},
	list: { paddingHorizontal: 16 },
	listFooter: { marginVertical: 16 },
	center: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
	},
});
