import NotificationDetailView from "@/views/notification-detail/notification-detail-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

const NotificationDetailPage = () => {
	return <NotificationDetailView />;
};

export default withRequireAuth(NotificationDetailPage);
