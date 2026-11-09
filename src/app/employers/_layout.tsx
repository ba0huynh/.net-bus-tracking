import { Stack } from "expo-router";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";

export default function EmployerProfileStackLayout() {
	return (
		<Stack
			screenOptions={{
				...useDefaultScreenOptions(),
			}}
		>
			{/* An employer's public profile and their public jobs list */}
			<Stack.Screen name="[userId]/index" />
			<Stack.Screen name="[userId]/jobs" />
		</Stack>
	);
}
