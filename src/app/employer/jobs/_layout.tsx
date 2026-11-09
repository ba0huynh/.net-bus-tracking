import { Stack } from "expo-router";
import { Platform, useWindowDimensions } from "react-native";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";

export default function EmployerJobsStackLayout() {
	// Desktop web: forms and lists read as a centered column rather than
	// stretching edge to edge. The header bar still spans the window.
	const { width } = useWindowDimensions();
	const isWideWeb = Platform.OS === "web" && width >= 900;

	const centered = (maxWidth: number) =>
		isWideWeb
			? {
					contentStyle: {
						width: "100%" as const,
						maxWidth,
						alignSelf: "center" as const,
					},
				}
			: {};

	const defaultOptions = useDefaultScreenOptions();

	// The desktop sidebar comes from DesktopShell around the root stack.
	return (
		<Stack
			screenOptions={{
				...defaultOptions,
				headerShown: true,
			}}
		>
			{/* Create job */}
			<Stack.Screen name="new" options={centered(880)} />
			{/* Create a job from an info dump, with the AI. Not narrowed here: a
			    narrowed screen leaves the navigator's grey showing at its sides, so
			    the view centers its own content and the page stays one colour. */}
			<Stack.Screen name="ai" />

			{/* Job details + nested tools */}
			<Stack.Screen name="[id]/index" options={centered(880)} />
			<Stack.Screen name="[id]/form" options={centered(880)} />
			<Stack.Screen name="[id]/add-shifts" options={centered(880)} />
			{/* Already laid out for desktop in its own view with in-page toolbar */}
			<Stack.Screen name="[id]/shifts" options={{ headerShown: false }} />
			<Stack.Screen name="[id]/worker-fields/index" options={centered(880)} />
			<Stack.Screen name="[id]/worker-fields/new" options={centered(880)} />
			<Stack.Screen name="[id]/workers/index" options={centered(1100)} />
			{/* Above the param route so the literal segment is not swallowed by it */}
			<Stack.Screen name="[id]/workers/pending" options={centered(1100)} />
			<Stack.Screen
				name="[id]/workers/[workerId]/index"
				options={centered(880)}
			/>
			<Stack.Screen
				name="[id]/workers/[workerId]/history"
				options={centered(880)}
			/>
		</Stack>
	);
}
