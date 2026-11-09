import ChangePasswordView from "@/views/change-password/change-password-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

const ChangePasswordPage = () => {
	return <ChangePasswordView />;
};

export default withRequireAuth(ChangePasswordPage);
