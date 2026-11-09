import { Redirect } from "expo-router";
import { isDevelopment } from "@/common/functions/isDevelopment";
import DevAccountView from "@/views/dev-account/dev-account-view";

const DevAccountPage = () => {
	// The route exists in every build — expo-router owns the file tree — so the
	// gate lives here rather than in the profile row that links to it.
	if (!isDevelopment()) return <Redirect href="/" />;
	return <DevAccountView />;
};

export default DevAccountPage;
