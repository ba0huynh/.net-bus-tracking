import ShiftHistoryView from "@/views/shift-history/shift-history-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

/** The worker's finished shifts, and confirming the ones they were paid for. */
function ShiftHistoryPage() {
	return <ShiftHistoryView />;
}

export default withRequireAuth(ShiftHistoryPage);
