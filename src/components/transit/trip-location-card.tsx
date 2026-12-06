import { useTranslation } from "react-i18next";
import type { TripLocation } from "@/api/types";
import { formatTime } from "@/common/format/time";
import Card from "@/components/ui/card";
import Text from "@/components/ui/text";

export default function TripLocationCard({
	location,
}: {
	location: TripLocation | null | undefined;
}) {
	const { t } = useTranslation();
	if (!location?.currentStop && !location?.lastStop && !location?.nextStop) {
		return null;
	}

	return (
		<Card style={{ gap: 4 }}>
			<Text variant="caption">{t("trip.gpsLocation")}</Text>
			{location.currentStop ? (
				<Text style={{ fontWeight: "700" }}>
					{t("trip.atStop", {
						name:
							location.currentStop.name ?? `#${location.currentStop.stopId}`,
					})}
				</Text>
			) : location.nextStop ? (
				<Text style={{ fontWeight: "700" }}>
					{t("trip.headingTo", {
						name: location.nextStop.name ?? `#${location.nextStop.stopId}`,
					})}
				</Text>
			) : null}
			{location.lastStop ? (
				<Text variant="caption">
					{t(
						location.lastStopEventType === "StopSkip"
							? "trip.lastStopSkipped"
							: "trip.lastStopArrived",
						{
							name: location.lastStop.name ?? `#${location.lastStop.stopId}`,
						},
					)}
					{location.lastStopOccurredAtUtc
						? ` · ${formatTime(location.lastStopOccurredAtUtc)}`
						: ""}
				</Text>
			) : null}
		</Card>
	);
}
