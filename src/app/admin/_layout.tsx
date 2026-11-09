import { Stack } from "expo-router";
import { RequireMode } from "@/components/screens/access-gates";

/** Admin side: signed-in users with an admin role or permission only. */
export default function AdminLayout() {
	return (
		<RequireMode mode="admin">
			<Stack screenOptions={{ headerShown: false }} />
		</RequireMode>
	);
}
