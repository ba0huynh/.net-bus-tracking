import { useLocalSearchParams } from "expo-router";
import WorkerGroupFormView from "@/views/worker-group-form/worker-group-form-view";

/** Editing one group. Same form as `new`, with the id filled in. */
const WorkerGroupEditPage = () => {
	const { groupId } = useLocalSearchParams<{ groupId: string }>();

	return <WorkerGroupFormView groupId={groupId} />;
};

export default WorkerGroupEditPage;
