import { Stack } from "expo-router";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";

export default function ReviewsStackLayout() {
	return (
		<Stack
			screenOptions={{
				...useDefaultScreenOptions(),
			}}
		>
			{/* Reviews about a user, and the ones they wrote */}
			<Stack.Screen name="[userId]" />
		</Stack>
	);
}
