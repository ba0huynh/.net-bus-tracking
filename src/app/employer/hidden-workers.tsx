import HiddenWorkerView from "@/views/hidden-worker/hidden-worker-view";

/**
 * One screen for all three scopes — the employer's overview, one job, or one
 * shift — selected by the optional `jobId` / `shiftId` params.
 */
const HiddenWorkersPage = () => {
	return <HiddenWorkerView />;
};

export default HiddenWorkersPage;
