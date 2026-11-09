import VerificationCodesView from "@/views/verification-codes/verification-codes-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

/** The verification codes the user has handed out, and taking them back. */
function VerificationCodesPage() {
	return <VerificationCodesView />;
}

export default withRequireAuth(VerificationCodesPage);
