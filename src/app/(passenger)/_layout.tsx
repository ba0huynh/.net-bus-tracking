import AppTabs from "@/components/navigation/app-tabs";

/** Passenger side: public, works without signing in. */
export default function PassengerLayout() {
	return <AppTabs mode="passenger" />;
}
