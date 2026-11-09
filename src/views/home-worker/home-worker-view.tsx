import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { ChevronUp } from "lucide-react-native";
import { useRef, useState } from "react";
import {
	ActivityIndicator,
	Platform,
	RefreshControl,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useInit } from "@/features/init/init.context";
import JobSearchCard from "@/features/job-search/components/JobSearchCard";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import NoJobsFilterScreen from "@/views/home-worker/components/NoJobsFilter";
import NoShiftsScreen from "@/views/home-worker/components/NoShifts";
import ListFooter from "./components/home-worker-view-footer";
import ListHeader from "./components/home-worker-view-header";
import JobSearchLoading from "./components/job-search-loading";
export default function HomeWorkerView() {
	const { auth } = useAuth().state;
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	// Desktop web: job cards in single column inside a centered page.
	const cols = 1;
	const jobs = useJobSearchStore((state) => state.jobSearch);
	const loading = useJobSearchStore((state) => state.isLoading);
	const { wasInit } = useInit();
	const FilterActive = useJobSearchStore(
		(state) =>
			state.filters.schedule ||
			!!state.filters.location ||
			state.filters.followedEmployers ||
			state.filters.approved ||
			!!state.filters.q.trim() ||
			state.filters.shifts.length > 0,
	);
	const hasTriggeredNearBottomRef = useRef(false);
	const isFullyLoaded = useJobSearchStore((state) => state.isFullyLoaded);
	const onNearBottom = () => {
		useJobSearchStore.getState().search({ token: auth?.session.token });
	};
	const flashListRef = useRef<FlashListRef<(typeof jobs)[0]>>(null);
	const [showScrollTop, setShowScrollTop] = useState(false);
	const scrollOffsetRef = useRef(0);

	const handleScroll = (event: any) => {
		const y = event.nativeEvent.contentOffset.y;
		scrollOffsetRef.current = y;
		setShowScrollTop(y > 300);
	};

	const scrollToTop = () => {
		flashListRef.current?.scrollToOffset({ offset: 0, animated: true });
	};

	const handleEndReached = () => {
		if (isFullyLoaded || loading) return;
		if (hasTriggeredNearBottomRef.current) return;
		hasTriggeredNearBottomRef.current = true;
		onNearBottom();
	};

	const renderItem = ({ item }: { item: (typeof jobs)[0] }) => (
		<JobSearchCard job={item} />
	);
	const handleRefresh = () => {
		useJobSearchStore
			.getState()
			.search({ reset: true, token: auth?.session.token });
	};
	return (
		<View style={{ ...styles.screen, backgroundColor: colors.background }}>
			<View surface="transparent" style={styles.wideWrap}>
				<FlashList
					ref={flashListRef}
					key={cols}
					numColumns={cols}
					showsVerticalScrollIndicator={false}
					data={jobs}
					// Card outlines until the first search has answered: an empty list
					// before then means "not loaded yet", not "no jobs" — and the splash
					// now lifts before init returns, so this is what a slow launch shows.
					ListEmptyComponent={
						!wasInit.worker || loading ? (
							<JobSearchLoading />
						) : FilterActive ? (
							<NoJobsFilterScreen />
						) : (
							<NoShiftsScreen />
						)
					}
					renderItem={renderItem}
					keyExtractor={(item) => item.id}
					ListHeaderComponent={ListHeader}
					ListFooterComponent={jobs.length > 0 ? ListFooter : null}
					// The top inset lives on the list content, not the screen: padding the
					// screen clipped the list at a fixed line below the status bar, so
					// cards were cut off mid-scroll. Here it scrolls away with the header.
					contentContainerStyle={{
						...styles.jobsListContent,
						paddingTop: insets.top,
					}}
					// The native spinner sits at the list's top edge, under the status bar
					// and the Dynamic Island. Android can offset it; iOS ignores
					// progressViewOffset, so there it is made invisible and the spinner
					// below is drawn instead — pull-to-refresh itself still works.
					refreshControl={
						<RefreshControl
							refreshing={loading}
							onRefresh={handleRefresh}
							progressViewOffset={insets.top}
							tintColor={Platform.OS === "ios" ? "transparent" : colors.primary}
							colors={[colors.primary]}
						/>
					}
					onEndReached={handleEndReached}
					onEndReachedThreshold={0.5}
					onScroll={handleScroll}
					scrollEventThrottle={16}
					onMomentumScrollEnd={() => {
						hasTriggeredNearBottomRef.current = false;
					}}
					onScrollEndDrag={() => {
						hasTriggeredNearBottomRef.current = false;
					}}
				/>
			</View>

			{/* Drawn by hand where the native pull-to-refresh spinner cannot show:
          iOS puts it under the status bar, and on web RefreshControl renders
          nothing at all — the list loaded with no sign that it was loading. */}
			{(Platform.OS === "ios" || Platform.OS === "web") && loading && (
				<View
					surface="transparent"
					style={[
						styles.topSpinner,
						{ top: insets.top + 8, pointerEvents: "none" },
					]}
				>
					<View
						surface="transparent"
						style={[
							styles.topSpinnerBubble,
							{ backgroundColor: colors.surface, borderColor: colors.border },
						]}
					>
						<ActivityIndicator size="small" color={colors.primary} />
					</View>
				</View>
			)}

			{showScrollTop && (
				<TouchableOpacity
					style={[styles.scrollTopButton, { backgroundColor: colors.primary }]}
					onPress={scrollToTop}
					activeOpacity={0.8}
				>
					<ChevronUp size={20} color="#fff" strokeWidth={2.5} />
				</TouchableOpacity>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	screen: {
		flex: 1,
	},
	wideWrap: {
		flex: 1,
		width: "100%",
		maxWidth: Platform.OS === "web" ? 720 : 1400,
		alignSelf: "center",
	},
	jobsListContent: {
		paddingBottom: 16,
	},
	topSpinner: {
		position: "absolute",
		left: 0,
		right: 0,
		alignItems: "center",
	},
	topSpinnerBubble: {
		width: 36,
		height: 36,
		borderRadius: 18,
		borderWidth: StyleSheet.hairlineWidth,
		alignItems: "center",
		justifyContent: "center",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.12,
			blur: 3,
		}),
	},
	scrollTopButton: {
		position: "absolute",
		bottom: 24,
		right: 20,
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 2,
			opacity: 0.2,
			blur: 4,
			elevation: 5,
		}),
	},
});
