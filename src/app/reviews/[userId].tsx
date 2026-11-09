import { Stack } from "expo-router";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";
import ReviewListView from "@/views/review-list/review-list-view";

const ReviewListPage = () => {
	return (
		<>
			<Stack.Screen options={useDefaultScreenOptions()} />
			<ReviewListView />
		</>
	);
};

export default ReviewListPage;
