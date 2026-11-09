import { Stack } from "expo-router";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";
import RequireAuth from "@/components/screens/RequireAuth";

/**
 * Nested stack for /organizations/* so back from `new` returns to the
 * organizations list rather than to whatever pushed it.
 *
 * `useDefaultScreenOptions` rather than `headerShown: false`: it gives iOS the
 * back chevron every other stack in the app has, and leaves Android to the
 * system back gesture — the screens themselves clear the status bar there.
 *
 * Expo Router only picks up `_layout.tsx` — `layout.tsx` is ignored.
 */
function OrganizationsStackLayoutContent() {
	return (
		<Stack screenOptions={useDefaultScreenOptions()}>
			<Stack.Screen name="index" />
			<Stack.Screen name="new" />
			<Stack.Screen name="invitations/index" />
			<Stack.Screen name="invitations/declined" />
			<Stack.Screen name="[organizationId]" />
		</Stack>
	);
}

export default function OrganizationsStackLayout() {
	return (
		<RequireAuth>
			<OrganizationsStackLayoutContent />
		</RequireAuth>
	);
}
