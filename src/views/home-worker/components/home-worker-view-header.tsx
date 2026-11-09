import { BadgeCheck, History, Search, UserCheck, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet } from "react-native";
import { Input } from "@/components/ui/input";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import CategoryFilter from "@/views/home-worker/components/Filters/CategoryFilter";
import { FilterButton } from "@/views/home-worker/components/Filters/FilterButton";
import LocationFilter from "@/views/home-worker/components/Filters/LocationFilter";
import PaymentFilter from "@/views/home-worker/components/Filters/PaymentFilter";
import ScheduleFilter from "@/views/home-worker/components/Filters/ScheduleFilter";
import ShiftFilter from "@/views/home-worker/components/Filters/ShiftFilter";
import JobAlertBanner from "@/views/home-worker/components/job-alert-banner";

const ListHeader = () => {
	const { t } = useTranslation();
	const filterShowAllJobs = useJobSearchStore(
		(state) => state.filters.showAllJobs,
	);
	const filterFollowed = useJobSearchStore(
		(state) => state.filters.followedEmployers,
	);
	const filterApproved = useJobSearchStore((state) => state.filters.approved);
	const onChange = useJobSearchStore((state) => state.onChange);
	// Both filters are about this viewer's own relationship to a job, so signed
	// out there is nothing for them to match — the server answers with an empty
	// list. Showing buttons that can only ever empty the feed is worse than not
	// showing them.
	const { auth } = useAuth().state;
	const { colors } = useTheme();
	const storedQuery = useJobSearchStore((state) => state.filters.q);
	const [text, setText] = useState(storedQuery);
	// Search 500 ms after the last keystroke rather than on every letter.
	useEffect(() => {
		if (text.trim() === storedQuery.trim()) return;
		const timer = setTimeout(() => {
			onChange({ q: text.trim(), token: auth?.session.token });
		}, 500);
		return () => clearTimeout(timer);
	}, [text, storedQuery, onChange, auth?.session.token]);
	return (
		<>
			<View surface="transparent" style={styles.searchWrap}>
				<Input
					value={text}
					onChangeText={setText}
					placeholder={t("filters.searchPlaceholder")}
					leftIcon={<Search size={18} color={colors.textMuted} />}
					rightIcon={text ? <X size={18} color={colors.textMuted} /> : undefined}
					onRightIconPress={() => setText("")}
					returnKeyType="search"
					autoCorrect={false}
					containerStyle={styles.searchBox}
				/>
			</View>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				style={styles.buttonScrollView}
				contentContainerStyle={styles.buttonContainer}
			>
				<LocationFilter />
				<ShiftFilter />
				<ScheduleFilter />
				<CategoryFilter />
				<PaymentFilter />
				{auth && (
					<>
						<FilterButton
							label={t("filters.followedEmployers")}
							isFilterActive={filterFollowed}
							onToggle={() => onChange({ followedEmployers: !filterFollowed })}
							icon={UserCheck}
						/>
						<FilterButton
							label={t("filters.approved")}
							isFilterActive={filterApproved}
							onToggle={() => onChange({ approved: !filterApproved })}
							icon={BadgeCheck}
						/>
					</>
				)}
				<FilterButton
					label={t("home.all")}
					isFilterActive={filterShowAllJobs}
					onToggle={() => onChange({ showAllJobs: !filterShowAllJobs })}
					icon={History}
				/>
			</ScrollView>
			<JobAlertBanner />
		</>
	);
};

export default ListHeader;

const styles = StyleSheet.create({
	searchWrap: {
		paddingHorizontal: 20,
		paddingTop: 12,
	},
	searchBox: {
		height: 48,
	},
	buttonScrollView: {
		maxHeight: 70,
		marginVertical: 4,
	},
	buttonContainer: {
		paddingVertical: 8,
		paddingHorizontal: 20,
		gap: 8,
	},
});
