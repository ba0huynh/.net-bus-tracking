import HomeEmployerView from "@/views/home-employer/home-employer-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

function HomeEmployerPage() {
	return <HomeEmployerView />;
}

export default withRequireAuth(HomeEmployerPage);
