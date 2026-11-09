import VerificationView from "@/views/verification/verification-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

function VerificationPage() {
	return <VerificationView />;
}

export default withRequireAuth(VerificationPage);
