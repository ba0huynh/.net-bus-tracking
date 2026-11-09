import { Stack, useSegments } from "expo-router";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";
import RequireAuth from "@/components/screens/RequireAuth";

function EmployerJobsStackLayoutContent() {
	return (
		<Stack
			screenOptions={{
				headerShown: false,
				animation: "default",
			}}
		>
			{/* Jobs list */}
			<Stack.Screen name="(tabs)" />

			{/* Create job */}
			<Stack.Screen name="jobs" />
			<Stack.Screen
				name="shifts/[shiftId]/index"
				options={useDefaultScreenOptions()}
			/>
			<Stack.Screen
				name="shifts/[shiftId]/pending"
				options={useDefaultScreenOptions()}
			/>
			<Stack.Screen
				name="shifts/[shiftId]/edit"
				options={useDefaultScreenOptions()}
			/>
			<Stack.Screen
				name="shifts/[shiftId]/slots"
				options={useDefaultScreenOptions()}
			/>
			<Stack.Screen
				name="shifts/[shiftId]/payments"
				options={useDefaultScreenOptions()}
			/>
			<Stack.Screen name="hidden-workers" options={useDefaultScreenOptions()} />
			<Stack.Screen
				name="pending-payments/[userId]"
				options={useDefaultScreenOptions()}
			/>
			{/* The layout hides headers by default; these opt back in so iOS gets a
          back chevron. Android relies on the system back gesture, as elsewhere. */}
			<Stack.Screen name="groups/index" options={useDefaultScreenOptions()} />
			<Stack.Screen name="groups/new" options={useDefaultScreenOptions()} />
			<Stack.Screen
				name="groups/[groupId]"
				options={useDefaultScreenOptions()}
			/>
			<Stack.Screen name="places" options={useDefaultScreenOptions()} />
		</Stack>
	);
}

/**
 * Everything under /employer needs an account except the tabs, which handle a
 * guest themselves (the profile tab offers sign-in) — so a link to a job,
 * shift or worker page shows the sign-in prompt rather than a spinner.
 */
export default function EmployerJobsStackLayout() {
	const segments = useSegments();
	return (
		<RequireAuth skip={segments[1] === "(tabs)"}>
			<EmployerJobsStackLayoutContent />
		</RequireAuth>
	);
}
