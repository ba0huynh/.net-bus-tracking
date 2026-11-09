import { Stack } from "expo-router";
import { RequireMode } from "@/components/screens/access-gates";

/** Driver side: signed-in users with the Driver role only. */
export default function DriverLayout() {
	return (
		<RequireMode mode="driver">
			<Stack screenOptions={{ headerShown: false }} />
		</RequireMode>
	);
}
