import { Stack } from "expo-router";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";
import RequireAuth from "@/components/screens/RequireAuth";

function PlacesStackLayoutContent() {
	return (
		<Stack
			screenOptions={{
				...useDefaultScreenOptions(),
			}}
		>
			{/* Create place */}
			<Stack.Screen name="new" />

			{/* View + edit an existing place */}
			<Stack.Screen name="[id]" />
		</Stack>
	);
}

export default function PlacesStackLayout() {
	return (
		<RequireAuth>
			<PlacesStackLayoutContent />
		</RequireAuth>
	);
}
