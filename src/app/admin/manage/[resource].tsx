import { useLocalSearchParams } from "expo-router";
import type { AdminResource } from "@/api/queries/admin.queries";
import { RESOURCES } from "@/features/admin/resources";
import NotFound from "@/app/+not-found";
import ResourceListView from "@/views/admin/resource-list-view";

export default function AdminResourceScreen() {
	const { resource } = useLocalSearchParams<{ resource: string }>();
	if (!(resource in RESOURCES)) return <NotFound />;
	return (
		<ResourceListView key={resource} resource={resource as AdminResource} />
	);
}
